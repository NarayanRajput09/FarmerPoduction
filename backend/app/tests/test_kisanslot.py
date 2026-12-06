from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
import json
import uuid

from fastapi.testclient import TestClient

from app.main import fastapi_app


def _login(client: TestClient, identifier: str, password: str) -> dict:
    resp = client.post(
        "/api/v1/auth/login",
        json={"identifier": identifier, "password": password},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()


def _auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_registration_forces_farmer_role_and_login_logout(client: TestClient):
    unique_mobile = f"91{uuid.uuid4().int % 100000000:08d}"
    reg_resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Kiran Kumari",
            "mobile_number": unique_mobile,
            "email": f"kiran_{unique_mobile}@test.in",
            "password": "Password@123",
            "state": "Madhya Pradesh",
            "district": "Bhopal",
            "village": "Kolar",
            "role": "admin",  # Must be ignored; public registration only creates farmer
        },
    )
    assert reg_resp.status_code == 201, reg_resp.text
    data = reg_resp.json()
    assert data["user"]["role"] == "farmer"
    assert data["user"]["farmer_profile"]["kyc_verification_status"] == "PENDING_AUTHORIZED_API"

    token = data["access_token"]
    me_resp = client.get("/api/v1/auth/me", headers=_auth_header(token))
    assert me_resp.status_code == 200
    assert me_resp.json()["mobile_number"] == unique_mobile

    # Logout revokes token
    logout_resp = client.post("/api/v1/auth/logout", headers=_auth_header(token))
    assert logout_resp.status_code == 200

    me_after = client.get("/api/v1/auth/me", headers=_auth_header(token))
    assert me_after.status_code == 401


def test_role_based_access_control(client: TestClient):
    farmer = _login(client, "9876543210", "Farmer@123")
    staff = _login(client, "9876543220", "Staff@123")
    officer = _login(client, "9876543230", "Officer@123")

    f_hdr = _auth_header(farmer["access_token"])
    s_hdr = _auth_header(staff["access_token"])
    o_hdr = _auth_header(officer["access_token"])

    assert client.get("/api/v1/staff/dashboard", headers=f_hdr).status_code == 403
    assert client.get("/api/v1/government/dashboard", headers=f_hdr).status_code == 403
    assert client.get("/api/v1/admin/users", headers=f_hdr).status_code == 403

    assert client.get("/api/v1/farmer/dashboard", headers=s_hdr).status_code == 403
    assert client.get("/api/v1/government/dashboard", headers=s_hdr).status_code == 403
    assert client.get("/api/v1/admin/users", headers=s_hdr).status_code == 403

    assert client.get("/api/v1/admin/users", headers=o_hdr).status_code == 403
    assert client.get("/api/v1/government/dashboard", headers=o_hdr).status_code == 200


def test_farmer_booking_lifecycle_staff_procurement_and_readiness(client: TestClient):
    farmer = _login(client, "9876543211", "Farmer@123")
    staff1 = _login(client, "9876543220", "Staff@123")
    f_hdr = _auth_header(farmer["access_token"])
    s_hdr = _auth_header(staff1["access_token"])

    centres = client.get("/api/v1/centres").json()
    bhopal_centre = next(c for c in centres if c["code"] == "MP-BPL-01")
    crops = client.get("/api/v1/crops").json()
    wheat = next(c for c in crops if c["code"] == "WHEAT")

    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    avail = client.get(
        f"/api/v1/centres/{bhopal_centre['id']}/availability?slot_date={tomorrow}"
    ).json()
    assert len(avail) >= 1
    assert any(slot["recommended"] for slot in avail)
    target_slot = avail[0]

    # Create booking
    b_resp = client.post(
        "/api/v1/farmer/bookings",
        headers=f_hdr,
        json={
            "centre_id": bhopal_centre["id"],
            "crop_id": wheat["id"],
            "slot_id": target_slot["id"],
            "estimated_quantity_quintals": 20.0,
            "notes": "Test harvest lot",
        },
    )
    assert b_resp.status_code == 201, b_resp.text
    booking = b_resp.json()
    assert booking["status"] == "BOOKED"
    assert booking["digital_token"]["token_number"].startswith("T-")

    # Duplicate booking same farmer/centre/date/crop rejected
    dup_resp = client.post(
        "/api/v1/farmer/bookings",
        headers=f_hdr,
        json={
            "centre_id": bhopal_centre["id"],
            "crop_id": wheat["id"],
            "slot_id": target_slot["id"],
            "estimated_quantity_quintals": 15.0,
        },
    )
    assert dup_resp.status_code == 409

    # Staff checks in farmer via QR payload
    arr_resp = client.post(
        "/api/v1/staff/arrivals",
        headers=s_hdr,
        json={"qr_payload": booking["digital_token"]["qr_payload"]},
    )
    assert arr_resp.status_code == 200, arr_resp.text
    staff_item = arr_resp.json()
    assert staff_item["status"] == "ARRIVED"
    proc_id = staff_item["procurement_id"]

    # Staff updates queue status
    q_resp = client.patch(
        f"/api/v1/staff/queue/{staff_item['queue_id']}",
        headers=s_hdr,
        json={"status": "SERVING"},
    )
    assert q_resp.status_code == 200

    # Staff progresses weighing -> quality -> completed -> paid
    w_resp = client.patch(
        f"/api/v1/staff/procurement/{proc_id}",
        headers=s_hdr,
        json={"stage": "WEIGHED", "gross_weight_quintals": 24.0, "tare_weight_quintals": 4.0},
    )
    assert w_resp.status_code == 200
    assert w_resp.json()["net_weight_quintals"] == 20.0

    qc_resp = client.patch(
        f"/api/v1/staff/procurement/{proc_id}",
        headers=s_hdr,
        json={"stage": "QUALITY_CHECKED", "moisture_pct": 11.0, "grade": "FAQ"},
    )
    assert qc_resp.status_code == 200

    comp_resp = client.patch(
        f"/api/v1/staff/procurement/{proc_id}",
        headers=s_hdr,
        json={"stage": "PROCUREMENT_COMPLETED"},
    )
    assert comp_resp.status_code == 200

    paid_resp = client.patch(
        f"/api/v1/staff/procurement/{proc_id}",
        headers=s_hdr,
        json={"stage": "PAID"},
    )
    assert paid_resp.status_code == 200
    assert paid_resp.json()["payment_status"] == "PAID"

    # Readiness check
    r_resp = client.get(f"/api/v1/centres/{bhopal_centre['id']}/readiness").json()
    assert r_resp["recommendation"] in ("GO", "WAIT", "RESCHEDULE")
    assert r_resp["weather"]["is_demo"] is True


def test_concurrent_booking_capacity_enforcement(client: TestClient):
    """
    Critical Concurrency Test:
    Admin creates a slot with max_capacity = 2.
    10 distinct farmers attempt to reserve that exact final slot concurrently.
    Exactly 2 reservations must succeed (201) and 8 must fail with 409 Conflict.
    """
    admin = _login(client, "9876543240", "Admin@123")
    a_hdr = _auth_header(admin["access_token"])

    centres = client.get("/api/v1/centres").json()
    centre_id = centres[0]["id"]
    crops = client.get("/api/v1/crops").json()
    crop_id = crops[0]["id"]

    future_date = (date.today() + timedelta(days=15)).isoformat()
    slot_resp = client.post(
        "/api/v1/admin/slots",
        headers=a_hdr,
        json={
            "centre_id": centre_id,
            "slot_date": future_date,
            "start_time": "17:00",
            "end_time": "18:00",
            "slot_label": "Concurrency Test Slot",
            "max_capacity": 2,
            "max_quantity_quintals": 500.0,
        },
    )
    assert slot_resp.status_code == 201, slot_resp.text
    slot_id = slot_resp.json()["id"]

    # Register 10 distinct farmers
    farmer_tokens = []
    for idx in range(10):
        mob = f"99{idx}{uuid.uuid4().int % 10000000:07d}"
        r = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"Concurrent Farmer {idx}",
                "mobile_number": mob,
                "password": "Password@123",
                "state": "Madhya Pradesh",
                "district": "Bhopal",
                "village": f"Village {idx}",
            },
        )
        assert r.status_code == 201, r.text
        farmer_tokens.append(r.json()["access_token"])

    def attempt_book(token: str) -> int:
        with TestClient(fastapi_app) as thread_client:
            resp = thread_client.post(
                "/api/v1/farmer/bookings",
                headers=_auth_header(token),
                json={
                    "centre_id": centre_id,
                    "crop_id": crop_id,
                    "slot_id": slot_id,
                    "estimated_quantity_quintals": 10.0,
                },
            )
            return resp.status_code

    with ThreadPoolExecutor(max_workers=10) as pool:
        statuses = list(pool.map(attempt_book, farmer_tokens))

    successes = statuses.count(201)
    conflicts = statuses.count(409)
    assert successes == 2, f"Expected exactly 2 bookings, got {statuses}"
    assert conflicts == 8, f"Expected 8 conflicts, got {statuses}"


def test_government_reports_sync_and_admin_audit_logs(client: TestClient):
    officer = _login(client, "9876543230", "Officer@123")
    admin = _login(client, "9876543240", "Admin@123")
    o_hdr = _auth_header(officer["access_token"])
    a_hdr = _auth_header(admin["access_token"])

    # Government analytics & CSV export
    analytics = client.get("/api/v1/government/analytics", headers=o_hdr)
    assert analytics.status_code == 200
    assert "procurement_trends" in analytics.json()

    csv_resp = client.get("/api/v1/government/reports?format=csv", headers=o_hdr)
    assert csv_resp.status_code == 200
    assert "booking_code" in csv_resp.text

    # Trigger government mock adapter sync
    sync_resp = client.post(
        "/api/v1/government/sync",
        headers=o_hdr,
        json={"source_portal": "MP_EUPARJAN"},
    )
    assert sync_resp.status_code == 200
    assert sync_resp.json()["sync_mode"] == "MOCK_ADAPTER"
    assert sync_resp.json()["records_imported"] >= 1

    # Admin audit logs & system health
    admin_dash = client.get("/api/v1/admin/dashboard", headers=a_hdr)
    assert admin_dash.status_code == 200
    assert admin_dash.json()["system_health"]["database"] == "healthy"

    audit_resp = client.get("/api/v1/admin/audit-logs", headers=a_hdr)
    assert audit_resp.status_code == 200
    assert len(audit_resp.json()) >= 1

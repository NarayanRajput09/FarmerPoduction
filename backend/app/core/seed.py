from datetime import date, datetime, timedelta, timezone
import json

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.integrations.gov_adapters import run_government_sync
from app.models.bookings import Booking, DigitalToken, QueueEntry
from app.models.catalog import Crop, ProcurementSeason, SlotSchedule
from app.models.centres import CentreStaffAssignment, ProcurementCentre
from app.models.operations import Notification, NotificationTemplate, SystemSetting
from app.models.procurement import PaymentRecord, ProcurementRecord, QualityCheck
from app.models.users import FarmerProfile, User
from app.services.booking_service import _sign_qr_payload


def seed_database(db: Session) -> None:
    """Idempotently seed demo accounts, centres, crops, slots, and sample procurement flows."""
    if not settings.SEED_DEMO_DATA:
        return

    if db.query(User).count() > 0:
        return

    today = date.today()
    now = datetime.now(timezone.utc)

    # 1. Users for all 4 roles
    farmer1 = User(
        full_name="Ramesh Patel",
        mobile_number="9876543210",
        email="ramesh.farmer@kisanslot.demo",
        password_hash=hash_password("Farmer@123"),
        role="farmer",
        state="Madhya Pradesh",
        district="Bhopal",
        village="Berasia",
        preferred_language="en",
    )
    farmer2 = User(
        full_name="Sunita Verma",
        mobile_number="9876543211",
        email="sunita.farmer@kisanslot.demo",
        password_hash=hash_password("Farmer@123"),
        role="farmer",
        state="Madhya Pradesh",
        district="Sehore",
        village="Ashta",
        preferred_language="hi",
    )
    farmer3 = User(
        full_name="Mahesh Yadav",
        mobile_number="9876543212",
        email="mahesh.farmer@kisanslot.demo",
        password_hash=hash_password("Farmer@123"),
        role="farmer",
        state="Madhya Pradesh",
        district="Bhopal",
        village="Phanda",
        preferred_language="en",
    )
    staff1 = User(
        full_name="Anil Sharma",
        mobile_number="9876543220",
        email="anil.staff@kisanslot.demo",
        password_hash=hash_password("Staff@123"),
        role="staff",
        state="Madhya Pradesh",
        district="Bhopal",
        village="Karond",
        preferred_language="en",
    )
    staff2 = User(
        full_name="Priya Tiwari",
        mobile_number="9876543221",
        email="priya.staff@kisanslot.demo",
        password_hash=hash_password("Staff@123"),
        role="staff",
        state="Madhya Pradesh",
        district="Sehore",
        village="Sehore Mandi",
        preferred_language="en",
    )
    officer = User(
        full_name="Dr. Rajesh Deshmukh",
        mobile_number="9876543230",
        email="officer@kisanslot.demo",
        password_hash=hash_password("Officer@123"),
        role="officer",
        state="Madhya Pradesh",
        district="Bhopal",
        village="Arera Hills",
        preferred_language="en",
    )
    admin = User(
        full_name="Vikram Singh",
        mobile_number="9876543240",
        email="admin@kisanslot.demo",
        password_hash=hash_password("Admin@123"),
        role="admin",
        state="Madhya Pradesh",
        district="Bhopal",
        village="Secretariat",
        preferred_language="en",
    )

    db.add_all([farmer1, farmer2, farmer3, staff1, staff2, officer, admin])
    db.flush()

    # Farmer profiles (explicitly no Aadhaar collected)
    db.add_all(
        [
            FarmerProfile(
                user_id=farmer1.id,
                farmer_code="KS-FRM-1001",
                land_area_acres=6.5,
                primary_crops="Wheat, Gram (Chana)",
                bank_account_last4="4821",
                ifsc_code="SBIN0001234",
                kyc_verification_status="PENDING_AUTHORIZED_API",
                identity_integration_ref="Pending authorized state farmer registry verification",
            ),
            FarmerProfile(
                user_id=farmer2.id,
                farmer_code="KS-FRM-1002",
                land_area_acres=4.0,
                primary_crops="Wheat (Sharbati), Soybean",
                bank_account_last4="7739",
                ifsc_code="PUNB0112200",
                kyc_verification_status="PENDING_AUTHORIZED_API",
                identity_integration_ref="Pending authorized state farmer registry verification",
            ),
            FarmerProfile(
                user_id=farmer3.id,
                farmer_code="KS-FRM-1003",
                land_area_acres=8.2,
                primary_crops="Wheat, Mustard",
                bank_account_last4="9012",
                ifsc_code="HDFC0000881",
                kyc_verification_status="PENDING_AUTHORIZED_API",
                identity_integration_ref="Pending authorized state farmer registry verification",
            ),
        ]
    )

    # 2. Procurement Centres across MP
    c1 = ProcurementCentre(
        code="MP-BPL-01",
        name="Karond Krishi Upaj Mandi, Bhopal",
        name_hi="करोंद कृषि उपज मंडी, भोपाल",
        state="Madhya Pradesh",
        district="Bhopal",
        address="Berasia Road, Karond, Bhopal, MP 462038",
        latitude=23.2965,
        longitude=77.4021,
        daily_capacity_slots=36,
        daily_capacity_quintals=1500.0,
        operational_status="OPERATIONAL",
        equipment_status="READY",
        staff_available_count=6,
        operational_notes="All 3 electronic weighbridges and moisture meters active.",
        contact_phone="0755-2741100",
    )
    c2 = ProcurementCentre(
        code="MP-SHR-01",
        name="Sehore Main Grain Mandi",
        name_hi="सीहोर मुख्य अनाज मंडी",
        state="Madhya Pradesh",
        district="Sehore",
        address="Mandi Road, Sehore, MP 466001",
        latitude=23.2032,
        longitude=77.0844,
        daily_capacity_slots=30,
        daily_capacity_quintals=1200.0,
        operational_status="OPERATIONAL",
        equipment_status="READY",
        staff_available_count=5,
        operational_notes="Sharbati wheat dedicated counter open.",
        contact_phone="07562-224511",
    )
    c3 = ProcurementCentre(
        code="MP-IND-01",
        name="Laxmibai Nagar Mandi, Indore",
        name_hi="लक्ष्मीबाई नगर मंडी, इंदौर",
        state="Madhya Pradesh",
        district="Indore",
        address="Laxmibai Nagar Industrial Area, Indore, MP 452006",
        latitude=22.7441,
        longitude=75.8473,
        daily_capacity_slots=40,
        daily_capacity_quintals=1800.0,
        operational_status="DELAYED",
        equipment_status="MAINTENANCE",
        staff_available_count=3,
        operational_notes="Weighbridge #2 calibration in progress; 30-min turnaround delay.",
        contact_phone="0731-2420900",
    )
    c4 = ProcurementCentre(
        code="MP-VDS-01",
        name="Vidisha Krishi Upaj Mandi",
        name_hi="विदिशा कृषि उपज मंडी",
        state="Madhya Pradesh",
        district="Vidisha",
        address="Sagar Road, Vidisha, MP 464001",
        latitude=23.5251,
        longitude=77.8081,
        daily_capacity_slots=24,
        daily_capacity_quintals=900.0,
        operational_status="OPERATIONAL",
        equipment_status="READY",
        staff_available_count=4,
        operational_notes="Normal operations.",
        contact_phone="07592-233180",
    )
    db.add_all([c1, c2, c3, c4])
    db.flush()

    db.add_all(
        [
            CentreStaffAssignment(
                user_id=staff1.id,
                centre_id=c1.id,
                designation="Senior Mandi Procurement Officer",
                is_primary=True,
            ),
            CentreStaffAssignment(
                user_id=staff2.id,
                centre_id=c2.id,
                designation="Centre Queue & Weighbridge Operator",
                is_primary=True,
            ),
        ]
    )

    # 3. Crops & Procurement Season
    wheat = Crop(
        code="WHEAT",
        name="Wheat",
        name_hi="गेहूँ",
        category="RABI_CEREAL",
        msp_per_quintal=2425.0,
        moisture_limit_pct=12.0,
    )
    paddy = Crop(
        code="PADDY",
        name="Paddy (Common)",
        name_hi="धान (सामान्य)",
        category="KHARIF_CEREAL",
        msp_per_quintal=2300.0,
        moisture_limit_pct=17.0,
    )
    soybean = Crop(
        code="SOYBEAN",
        name="Soybean",
        name_hi="सोयाबीन",
        category="OILSEED",
        msp_per_quintal=4892.0,
        moisture_limit_pct=12.0,
    )
    chana = Crop(
        code="CHANA",
        name="Gram (Chana)",
        name_hi="चना",
        category="PULSE",
        msp_per_quintal=5650.0,
        moisture_limit_pct=12.0,
    )
    mustard = Crop(
        code="MUSTARD",
        name="Mustard",
        name_hi="सरसों",
        category="OILSEED",
        msp_per_quintal=5950.0,
        moisture_limit_pct=8.0,
    )
    db.add_all([wheat, paddy, soybean, chana, mustard])
    db.flush()

    season = ProcurementSeason(
        name="Rabi Marketing Season 2026-27",
        name_hi="रबी विपणन सत्र 2026-27",
        season_type="RABI",
        start_date=today - timedelta(days=30),
        end_date=today + timedelta(days=60),
        is_active=True,
    )
    db.add(season)
    db.flush()

    # 4. Slot schedules for today and next 6 days across all 4 centres
    slot_windows = [
        ("09:00", "11:00", "Morning Window (09:00 - 11:00)"),
        ("11:30", "13:30", "Midday Window (11:30 - 13:30)"),
        ("14:30", "16:30", "Afternoon Window (14:30 - 16:30)"),
    ]
    created_slots = {}
    for centre in [c1, c2, c3, c4]:
        for day_offset in range(0, 7):
            s_date = today + timedelta(days=day_offset)
            for idx, (st, et, label) in enumerate(slot_windows):
                slot = SlotSchedule(
                    centre_id=centre.id,
                    season_id=season.id,
                    slot_date=s_date,
                    start_time=st,
                    end_time=et,
                    slot_label=label,
                    max_capacity=10,
                    booked_count=0,
                    max_quantity_quintals=350.0,
                    booked_quantity_quintals=0.0,
                    is_active=True,
                )
                db.add(slot)
                db.flush()
                created_slots[(centre.id, day_offset, idx)] = slot

    # 5. Seed realistic sample bookings & procurement records
    # Booking A: Farmer 1 today at Bhopal (BOOKED, active token T-002 in queue)
    slot_c1_today_0 = created_slots[(c1.id, 0, 0)]
    slot_c1_today_1 = created_slots[(c1.id, 0, 1)]
    slot_c2_today_0 = created_slots[(c2.id, 0, 0)]

    # Completed & Paid historical booking for Farmer 1 (3 days ago -> create a past slot)
    past_slot = SlotSchedule(
        centre_id=c1.id,
        season_id=season.id,
        slot_date=today - timedelta(days=3),
        start_time="09:00",
        end_time="11:00",
        slot_label="Morning Window (09:00 - 11:00)",
        max_capacity=10,
        booked_count=1,
        max_quantity_quintals=350.0,
        booked_quantity_quintals=28.5,
        is_active=True,
    )
    db.add(past_slot)
    db.flush()

    b_past = Booking(
        booking_code=f"KSB-{(today - timedelta(days=3)).strftime('%Y%m%d')}-A101",
        farmer_id=farmer1.id,
        centre_id=c1.id,
        crop_id=chana.id,
        season_id=season.id,
        slot_id=past_slot.id,
        booking_date=past_slot.slot_date,
        estimated_quantity_quintals=28.5,
        status="PAID",
        notes="Past completed procurement demo record",
    )
    db.add(b_past)
    db.flush()

    past_qr = json.dumps({"booking_code": b_past.booking_code, "token": "T-001", "centre_code": c1.code})
    db.add(
        DigitalToken(
            booking_id=b_past.id,
            token_number="T-001",
            token_sequence=1,
            qr_payload=past_qr,
            qr_signature=_sign_qr_payload(past_qr),
            expires_at=now - timedelta(days=2),
            is_valid=False,
        )
    )
    db.add(
        QueueEntry(
            booking_id=b_past.id,
            centre_id=c1.id,
            queue_date=past_slot.slot_date,
            token_number="T-001",
            token_sequence=1,
            status="COMPLETED",
            estimated_wait_minutes=0,
            checked_in_at=now - timedelta(days=3, hours=3),
            completed_at=now - timedelta(days=3, hours=2),
        )
    )
    pr_past = ProcurementRecord(
        booking_id=b_past.id,
        farmer_id=farmer1.id,
        centre_id=c1.id,
        crop_id=chana.id,
        staff_id=staff1.id,
        current_stage="PAID",
        gross_weight_quintals=32.0,
        tare_weight_quintals=4.0,
        net_weight_quintals=28.0,
        accepted_quantity_quintals=28.0,
        msp_rate_per_quintal=chana.msp_per_quintal,
        total_amount=28.0 * chana.msp_per_quintal,
        weighbridge_slip_no="WB-BPL-2026-0912",
        operational_notes="Clean FAQ Chana lot",
        arrived_at=now - timedelta(days=3, hours=3),
        weighed_at=now - timedelta(days=3, hours=2, minutes=30),
        quality_checked_at=now - timedelta(days=3, hours=2),
        completed_at=now - timedelta(days=3, hours=1),
    )
    db.add(pr_past)
    db.flush()
    db.add(
        QualityCheck(
            procurement_record_id=pr_past.id,
            inspector_id=staff1.id,
            moisture_pct=10.8,
            foreign_matter_pct=0.4,
            damaged_grain_pct=0.8,
            grade="FAQ",
            passed=True,
            remarks="Within FAQ norms",
            checked_at=now - timedelta(days=3, hours=2),
        )
    )
    db.add(
        PaymentRecord(
            procurement_record_id=pr_past.id,
            farmer_id=farmer1.id,
            crop_quantity_quintals=28.0,
            msp_reference_value=chana.msp_per_quintal,
            amount=28.0 * chana.msp_per_quintal,
            status="PAID",
            payment_reference="DEMO-PFMS-2026-000912",
            is_simulated=True,
            transaction_date=now - timedelta(days=2),
            remarks="Simulated MSP DBT payout for demonstration",
        )
    )

    # Booking B: Farmer 3 today at Bhopal (SERVING right now, Token T-001)
    slot_c1_today_0.booked_count += 1
    slot_c1_today_0.booked_quantity_quintals += 35.0
    b_serving = Booking(
        booking_code=f"KSB-{today.strftime('%Y%m%d')}-B101",
        farmer_id=farmer3.id,
        centre_id=c1.id,
        crop_id=wheat.id,
        season_id=season.id,
        slot_id=slot_c1_today_0.id,
        booking_date=today,
        estimated_quantity_quintals=35.0,
        status="ARRIVED",
    )
    db.add(b_serving)
    db.flush()
    q_b1 = json.dumps({"booking_code": b_serving.booking_code, "token": "T-001", "centre_code": c1.code})
    db.add(
        DigitalToken(
            booking_id=b_serving.id,
            token_number="T-001",
            token_sequence=1,
            qr_payload=q_b1,
            qr_signature=_sign_qr_payload(q_b1),
            expires_at=now + timedelta(hours=18),
            is_valid=True,
        )
    )
    db.add(
        QueueEntry(
            booking_id=b_serving.id,
            centre_id=c1.id,
            queue_date=today,
            token_number="T-001",
            token_sequence=1,
            status="SERVING",
            estimated_wait_minutes=5,
            checked_in_at=now - timedelta(minutes=25),
            called_at=now - timedelta(minutes=10),
            served_at=now - timedelta(minutes=5),
        )
    )
    db.add(
        ProcurementRecord(
            booking_id=b_serving.id,
            farmer_id=farmer3.id,
            centre_id=c1.id,
            crop_id=wheat.id,
            staff_id=staff1.id,
            current_stage="ARRIVED",
            msp_rate_per_quintal=wheat.msp_per_quintal,
            arrived_at=now - timedelta(minutes=25),
        )
    )

    # Booking C: Farmer 1 today at Bhopal (BOOKED, Token T-002, WAITING in queue)
    slot_c1_today_0.booked_count += 1
    slot_c1_today_0.booked_quantity_quintals += 24.0
    b_active = Booking(
        booking_code=f"KSB-{today.strftime('%Y%m%d')}-B102",
        farmer_id=farmer1.id,
        centre_id=c1.id,
        crop_id=wheat.id,
        season_id=season.id,
        slot_id=slot_c1_today_0.id,
        booking_date=today,
        estimated_quantity_quintals=24.0,
        status="BOOKED",
        notes="Tractor trolley #MP04-AB-1190",
    )
    db.add(b_active)
    db.flush()
    q_b2 = json.dumps({"booking_code": b_active.booking_code, "token": "T-002", "centre_code": c1.code})
    db.add(
        DigitalToken(
            booking_id=b_active.id,
            token_number="T-002",
            token_sequence=2,
            qr_payload=q_b2,
            qr_signature=_sign_qr_payload(q_b2),
            expires_at=now + timedelta(hours=18),
            is_valid=True,
        )
    )
    db.add(
        QueueEntry(
            booking_id=b_active.id,
            centre_id=c1.id,
            queue_date=today,
            token_number="T-002",
            token_sequence=2,
            status="WAITING",
            estimated_wait_minutes=12,
        )
    )
    db.add(
        ProcurementRecord(
            booking_id=b_active.id,
            farmer_id=farmer1.id,
            centre_id=c1.id,
            crop_id=wheat.id,
            current_stage="BOOKED",
            msp_rate_per_quintal=wheat.msp_per_quintal,
        )
    )

    # Booking D: Farmer 2 today at Sehore (PAYMENT_PROCESSING demo)
    slot_c2_today_0.booked_count += 1
    slot_c2_today_0.booked_quantity_quintals += 18.0
    b_sehore = Booking(
        booking_code=f"KSB-{today.strftime('%Y%m%d')}-S201",
        farmer_id=farmer2.id,
        centre_id=c2.id,
        crop_id=soybean.id,
        season_id=season.id,
        slot_id=slot_c2_today_0.id,
        booking_date=today,
        estimated_quantity_quintals=18.0,
        status="PAYMENT_PROCESSING",
    )
    db.add(b_sehore)
    db.flush()
    q_s1 = json.dumps({"booking_code": b_sehore.booking_code, "token": "T-001", "centre_code": c2.code})
    db.add(
        DigitalToken(
            booking_id=b_sehore.id,
            token_number="T-001",
            token_sequence=1,
            qr_payload=q_s1,
            qr_signature=_sign_qr_payload(q_s1),
            expires_at=now + timedelta(hours=18),
            is_valid=False,
        )
    )
    db.add(
        QueueEntry(
            booking_id=b_sehore.id,
            centre_id=c2.id,
            queue_date=today,
            token_number="T-001",
            token_sequence=1,
            status="COMPLETED",
            estimated_wait_minutes=0,
            checked_in_at=now - timedelta(hours=2),
            completed_at=now - timedelta(hours=1),
        )
    )
    pr_sehore = ProcurementRecord(
        booking_id=b_sehore.id,
        farmer_id=farmer2.id,
        centre_id=c2.id,
        crop_id=soybean.id,
        staff_id=staff2.id,
        current_stage="PAYMENT_PROCESSING",
        gross_weight_quintals=21.5,
        tare_weight_quintals=3.5,
        net_weight_quintals=18.0,
        accepted_quantity_quintals=18.0,
        msp_rate_per_quintal=soybean.msp_per_quintal,
        total_amount=18.0 * soybean.msp_per_quintal,
        weighbridge_slip_no="WB-SHR-2026-0415",
        operational_notes="Verified Grade A Soybean",
        arrived_at=now - timedelta(hours=2),
        weighed_at=now - timedelta(hours=1, minutes=40),
        quality_checked_at=now - timedelta(hours=1, minutes=20),
        completed_at=now - timedelta(hours=1),
    )
    db.add(pr_sehore)
    db.flush()
    db.add(
        QualityCheck(
            procurement_record_id=pr_sehore.id,
            inspector_id=staff2.id,
            moisture_pct=11.2,
            foreign_matter_pct=0.3,
            damaged_grain_pct=0.5,
            grade="GRADE_A",
            passed=True,
            remarks="Moisture within 12% limit",
        )
    )
    db.add(
        PaymentRecord(
            procurement_record_id=pr_sehore.id,
            farmer_id=farmer2.id,
            crop_quantity_quintals=18.0,
            msp_reference_value=soybean.msp_per_quintal,
            amount=18.0 * soybean.msp_per_quintal,
            status="PROCESSING",
            payment_reference="DEMO-PFMS-2026-001044",
            is_simulated=True,
            remarks="Simulated payment queued for settlement",
        )
    )

    # Sample notifications
    db.add_all(
        [
            Notification(
                user_id=farmer1.id,
                title="Upcoming Slot Confirmed: T-002",
                title_hi="आगामी स्लॉट कन्फर्म: T-002",
                message=f"Your token T-002 at {c1.name} is queued for today ({slot_c1_today_0.start_time}-{slot_c1_today_0.end_time}).",
                message_hi=f"{c1.name_hi} पर आज आपका टोकन T-002 कतार में है।",
                category="BOOKING",
                channel="IN_APP",
            ),
            Notification(
                user_id=farmer1.id,
                title="Simulated MSP Payment Settled",
                title_hi="डेमो MSP भुगतान पूर्ण",
                message="Demo payment reference DEMO-PFMS-2026-000912 for 28.0 quintals Chana marked PAID.",
                message_hi="28.0 क्विंटल चना का डेमो भुगतान DEMO-PFMS-2026-000912 पूर्ण हो गया है।",
                category="PAYMENT",
                channel="IN_APP",
            ),
        ]
    )

    # 6. Notification Templates & System Settings
    db.add_all(
        [
            NotificationTemplate(
                code="BOOKING_CONFIRMED",
                name="Slot Booking Confirmation",
                channel="SMS_MOCK",
                subject_en="Slot Confirmed: {token_number}",
                subject_hi="स्लॉट पुष्टि: {token_number}",
                body_en="Booking {booking_code} confirmed at {centre_name} on {date}.",
                body_hi="{centre_name} पर {date} के लिए बुकिंग {booking_code} कन्फर्म।",
            ),
            NotificationTemplate(
                code="QUEUE_CALLED",
                name="Token Called at Weighbridge",
                channel="IN_APP",
                subject_en="Token {token_number} Called",
                subject_hi="टोकन {token_number} बुलाया गया",
                body_en="Please proceed to Weighbridge Counter 1 with your QR pass.",
                body_hi="कृपया अपने QR पास के साथ तौल कांटे पर पहुँचें।",
            ),
            NotificationTemplate(
                code="PAYMENT_PAID",
                name="MSP Payment Settled (Demo)",
                channel="EMAIL_MOCK",
                subject_en="Payment Settled: {payment_ref}",
                subject_hi="भुगतान पूर्ण: {payment_ref}",
                body_en="Simulated MSP transfer of INR {amount} completed.",
                body_hi="₹{amount} का डेमो MSP भुगतान पूर्ण हुआ।",
            ),
        ]
    )

    db.add_all(
        [
            SystemSetting(
                key="MAX_BOOKING_QTY_QUINTALS",
                value="250",
                description="Maximum estimated crop quantity allowed per single slot booking",
            ),
            SystemSetting(
                key="QUEUE_WAIT_PER_FARMER_MIN",
                value="12",
                description="Estimated average processing minutes per farmer token",
            ),
            SystemSetting(
                key="HIGH_QUEUE_WAIT_THRESHOLD",
                value="8",
                description="Waiting token threshold triggering WAIT readiness advisory",
            ),
        ]
    )

    # 7. Seed initial Government Mock Sync logs
    run_government_sync(db, source_portal="MP_EUPARJAN", triggered_by=officer.id)
    run_government_sync(db, source_portal="CFPP", triggered_by=officer.id)

    db.commit()

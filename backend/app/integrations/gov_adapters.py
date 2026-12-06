from abc import ABC, abstractmethod
from datetime import datetime, timezone
import json
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.operations import GovernmentSyncLog


class BaseGovernmentAdapter(ABC):
    """Abstract adapter for authorized government procurement portal integrations."""

    portal_code: str
    portal_name: str

    @abstractmethod
    def fetch_records(self, district_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        """Fetch records from authorized API or clearly labelled sample dataset."""

    def validate_records(self, records: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], List[str]]:
        valid = []
        errors = []
        required_fields = {"external_ref_id", "district", "centre_code", "crop", "procured_quintals"}
        for idx, rec in enumerate(records):
            missing = required_fields - set(rec.keys())
            if missing:
                errors.append(f"Row {idx + 1}: Missing required fields {sorted(missing)}")
                continue
            try:
                qty = float(rec["procured_quintals"])
                if qty <= 0:
                    errors.append(f"Row {idx + 1}: procured_quintals must be positive")
                    continue
            except (TypeError, ValueError):
                errors.append(f"Row {idx + 1}: invalid numeric procured_quintals")
                continue
            valid.append(rec)
        return valid, errors


class MPEUparjanMockAdapter(BaseGovernmentAdapter):
    portal_code = "MP_EUPARJAN"
    portal_name = "Madhya Pradesh e-Uparjan Portal (Mock Sample Dataset)"

    def fetch_records(self, district_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        sample = [
            {
                "external_ref_id": "EUP-MP-2026-88401",
                "state": "Madhya Pradesh",
                "district": "Bhopal",
                "centre_code": "MP-BPL-01",
                "crop": "Wheat",
                "registered_farmers": 1420,
                "procured_quintals": 18450.5,
                "msp_rate": 2425.0,
                "data_label": "SAMPLE_GOVERNMENT_REFERENCE_DATA",
            },
            {
                "external_ref_id": "EUP-MP-2026-88402",
                "state": "Madhya Pradesh",
                "district": "Sehore",
                "centre_code": "MP-SHR-01",
                "crop": "Wheat (Sharbati)",
                "registered_farmers": 1980,
                "procured_quintals": 26120.0,
                "msp_rate": 2425.0,
                "data_label": "SAMPLE_GOVERNMENT_REFERENCE_DATA",
            },
            {
                "external_ref_id": "EUP-MP-2026-88403",
                "state": "Madhya Pradesh",
                "district": "Indore",
                "centre_code": "MP-IND-01",
                "crop": "Soybean",
                "registered_farmers": 1150,
                "procured_quintals": 14280.0,
                "msp_rate": 4892.0,
                "data_label": "SAMPLE_GOVERNMENT_REFERENCE_DATA",
            },
        ]
        if district_filter:
            return [r for r in sample if r["district"].lower() == district_filter.lower()]
        return sample


class CFPPMockAdapter(BaseGovernmentAdapter):
    portal_code = "CFPP"
    portal_name = "Central Foodgrains Procurement Portal (Mock Sample Dataset)"

    def fetch_records(self, district_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        sample = [
            {
                "external_ref_id": "CFPP-NAT-2026-4101",
                "state": "Madhya Pradesh",
                "district": "Bhopal",
                "centre_code": "MP-BPL-01",
                "crop": "Paddy (Common)",
                "registered_farmers": 960,
                "procured_quintals": 11900.0,
                "msp_rate": 2300.0,
                "data_label": "SAMPLE_GOVERNMENT_REFERENCE_DATA",
            },
            {
                "external_ref_id": "CFPP-NAT-2026-4102",
                "state": "Madhya Pradesh",
                "district": "Ujjain",
                "centre_code": "MP-UJN-01",
                "crop": "Gram (Chana)",
                "registered_farmers": 1310,
                "procured_quintals": 16740.0,
                "msp_rate": 5650.0,
                "data_label": "SAMPLE_GOVERNMENT_REFERENCE_DATA",
            },
        ]
        if district_filter:
            return [r for r in sample if r["district"].lower() == district_filter.lower()]
        return sample


class StatePortalMockAdapter(BaseGovernmentAdapter):
    portal_code = "STATE_PORTAL"
    portal_name = "Authorized State Foodgrain Procurement API (Mock Sample Dataset)"

    def fetch_records(self, district_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        sample = [
            {
                "external_ref_id": "ST-MP-2026-7712",
                "state": "Madhya Pradesh",
                "district": "Vidisha",
                "centre_code": "MP-VDS-01",
                "crop": "Mustard",
                "registered_farmers": 870,
                "procured_quintals": 9420.0,
                "msp_rate": 5950.0,
                "data_label": "SAMPLE_GOVERNMENT_REFERENCE_DATA",
            }
        ]
        if district_filter:
            return [r for r in sample if r["district"].lower() == district_filter.lower()]
        return sample


ADAPTER_REGISTRY: Dict[str, BaseGovernmentAdapter] = {
    "MP_EUPARJAN": MPEUparjanMockAdapter(),
    "CFPP": CFPPMockAdapter(),
    "STATE_PORTAL": StatePortalMockAdapter(),
}


def get_adapter_configurations() -> List[Dict[str, Any]]:
    return [
        {
            "portal_code": "MP_EUPARJAN",
            "name": "Madhya Pradesh e-Uparjan Portal",
            "mode": "MOCK_ADAPTER" if settings.GOV_INTEGRATION_MODE != "authorized_api" else "AUTHORIZED_API",
            "enabled": settings.EUPARJAN_ADAPTER_ENABLED,
            "connection_status": "SANDBOX_MOCK_READY",
            "note": "Uses clearly labelled sample datasets. Live portal sync requires authorized government API credentials and agency whitelist.",
        },
        {
            "portal_code": "CFPP",
            "name": "Central Foodgrains Procurement Portal (CFPP)",
            "mode": "MOCK_ADAPTER" if settings.GOV_INTEGRATION_MODE != "authorized_api" else "AUTHORIZED_API",
            "enabled": settings.CFPP_ADAPTER_ENABLED,
            "connection_status": "SANDBOX_MOCK_READY",
            "note": "Uses clearly labelled sample datasets. No public government endpoints are scraped or invented.",
        },
        {
            "portal_code": "STATE_PORTAL",
            "name": "Authorized State Foodgrain Procurement Portal API",
            "mode": "MOCK_ADAPTER" if settings.GOV_INTEGRATION_MODE != "authorized_api" else "AUTHORIZED_API",
            "enabled": settings.STATE_PORTAL_ADAPTER_ENABLED,
            "connection_status": "SANDBOX_MOCK_READY",
            "note": "Integration service layer ready for state-authorized OAuth2/mTLS endpoints.",
        },
    ]


def run_government_sync(
    db: Session,
    *,
    source_portal: str,
    triggered_by: Optional[int],
    district_filter: Optional[str] = None,
    custom_records: Optional[List[Dict[str, Any]]] = None,
) -> GovernmentSyncLog:
    adapter = ADAPTER_REGISTRY.get(source_portal)
    if not adapter:
        raise ValueError(f"Unsupported portal: {source_portal}")

    raw_records = custom_records if custom_records is not None else adapter.fetch_records(district_filter)
    valid_records, errors = adapter.validate_records(raw_records)

    status = "SUCCESS" if not errors else ("PARTIAL" if valid_records else "FAILED")
    log_entry = GovernmentSyncLog(
        source_portal=source_portal,
        sync_mode="MOCK_ADAPTER",
        status=status,
        records_fetched=len(raw_records),
        records_validated=len(valid_records),
        records_imported=len(valid_records),
        error_count=len(errors),
        summary_message=(
            f"Imported {len(valid_records)}/{len(raw_records)} sample reference records from {adapter.portal_name}."
        ),
        error_details_json=json.dumps(errors) if errors else None,
        sample_dataset_json=json.dumps(valid_records),
        triggered_by=triggered_by,
        synced_at=datetime.now(timezone.utc),
    )
    db.add(log_entry)
    db.flush()
    return log_entry

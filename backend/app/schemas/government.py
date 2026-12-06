from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class GovSyncTriggerRequest(BaseModel):
    source_portal: str = Field(..., pattern="^(MP_EUPARJAN|CFPP|STATE_PORTAL)$")
    district_filter: Optional[str] = None


class GovSyncImportRequest(BaseModel):
    source_portal: str = Field(..., pattern="^(MP_EUPARJAN|CFPP|STATE_PORTAL)$")
    records: List[Dict[str, Any]] = Field(..., min_length=1, max_length=500)


class GovSyncLogOut(BaseModel):
    id: int
    source_portal: str
    sync_mode: str
    status: str
    records_fetched: int
    records_validated: int
    records_imported: int
    error_count: int
    summary_message: str
    error_details_json: Optional[str] = None
    sample_dataset_json: Optional[str] = None
    synced_at: datetime

    model_config = {"from_attributes": True}

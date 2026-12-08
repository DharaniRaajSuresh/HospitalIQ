"""Global dashboard statistics service backed by shared TTLCache."""
from datetime import UTC, datetime

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.core.ttl_cache import TTLCache
from backend.models import HospitalBed, HospitalOutcome, MortalityRecord, PatientAdmission

_stats_cache: TTLCache[dict] = TTLCache(default_ttl=300.0)


def get_system_stats(db: Session) -> dict:
    cached = _stats_cache.get("system_stats")
    if cached is not None:
        return cached
    result = {
        "beds": db.query(func.count(HospitalBed.id)).scalar() or 0,
        "mortality_records": db.query(func.count(MortalityRecord.id)).scalar() or 0,
        "hospitals": db.query(func.count(HospitalOutcome.id)).scalar() or 0,
        "patients": db.query(func.count(PatientAdmission.id)).scalar() or 0,
        "districts": db.query(MortalityRecord.district).distinct().count(),
        "states": db.query(MortalityRecord.state).distinct().count(),
        "timestamp": datetime.now(UTC).isoformat(),
    }
    _stats_cache.set("system_stats", result)
    return result

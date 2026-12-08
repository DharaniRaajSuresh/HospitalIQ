"""Global search service across patients and hospitals."""
from sqlalchemy.orm import Session

from backend.models import HospitalOutcome, Patient


def search_entities(query: str, limit: int, db: Session) -> dict:
    term = f"%{query}%"
    patients = (
        db.query(Patient.id, Patient.patient_name, Patient.state, Patient.district)
        .filter(Patient.patient_name.ilike(term))
        .limit(limit)
        .all()
    )
    hospitals = (
        db.query(
            HospitalOutcome.hospital_id,
            HospitalOutcome.hospital_name,
            HospitalOutcome.state,
            HospitalOutcome.district,
            HospitalOutcome.hospital_type,
        )
        .filter(HospitalOutcome.hospital_name.ilike(term))
        .distinct(HospitalOutcome.hospital_name)
        .limit(limit)
        .all()
    )
    return {
        "patients": [
            {"id": p.id, "name": p.patient_name, "state": p.state, "district": p.district}
            for p in patients
        ],
        "hospitals": [
            {
                "id": h.hospital_id,
                "name": h.hospital_name,
                "state": h.state,
                "district": h.district,
                "type": h.hospital_type,
            }
            for h in hospitals
        ],
        "query": query,
    }

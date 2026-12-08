"""Hospital outcomes, patient admissions, patient demographics, and virus SQL context fetchers."""
import logging

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.models import HospitalOutcome, Patient, PatientAdmission, VirusRegistry

logger = logging.getLogger(__name__)


def get_hospital_stats(hospital_repo, state: str = None, disease: str = None) -> dict:
    try:
        return hospital_repo.get_summary_stats(state=state, disease=disease)
    except Exception as e:
        logger.warning(f"Hospital stats failed: {e}")
        return {}


def get_hospital_rankings(db: Session, hospital_repo, disease: str = None, state: str = None, top_n: int = 10) -> list:
    try:
        if disease:
            return hospital_repo.get_top_hospitals(disease, top_n, state)
        q = db.query(HospitalOutcome)
        if state:
            q = q.filter(HospitalOutcome.state == state)
        results = q.order_by(HospitalOutcome.hospital_score.desc()).limit(top_n).all()
        return [
            {
                "rank": i + 1,
                "hospital_name": r.hospital_name,
                "state": r.state,
                "disease": r.disease,
                "success_rate": r.success_rate,
                "hospital_score": r.hospital_score,
                "rating": r.rating,
                "total_cases": r.total_cases,
                "icu_beds": r.icu_beds,
                "specialist_count": r.specialist_count,
                "avg_stay_days": r.avg_stay_days,
            }
            for i, r in enumerate(results)
        ]
    except Exception as e:
        logger.warning(f"Hospital rankings failed: {e}")
        return []


def get_hospital_by_district(db: Session, state: str, disease: str = None) -> list[dict]:
    try:
        q = db.query(
            HospitalOutcome.district,
            func.count(HospitalOutcome.hospital_id.distinct()),
            func.avg(HospitalOutcome.hospital_score),
        ).filter(HospitalOutcome.state == state)
        if disease:
            q = q.filter(HospitalOutcome.disease == disease)
        rows = q.group_by(HospitalOutcome.district).order_by(func.avg(HospitalOutcome.hospital_score).desc()).limit(10).all()
        return [{"district": r[0], "hospital_count": r[1], "avg_score": round(float(r[2] or 0), 2)} for r in rows]
    except Exception as e:
        logger.warning(f"Hospital by district failed: {e}")
        return []


def get_hospital_type_breakdown(db: Session, state: str = None) -> list[dict]:
    try:
        q = db.query(
            HospitalOutcome.hospital_type,
            func.count(HospitalOutcome.hospital_id.distinct()),
            func.avg(HospitalOutcome.hospital_score),
        )
        if state:
            q = q.filter(HospitalOutcome.state == state)
        rows = q.group_by(HospitalOutcome.hospital_type).all()
        return [{"hospital_type": r[0], "hospital_count": r[1], "avg_score": round(float(r[2] or 0), 2)} for r in rows]
    except Exception as e:
        logger.warning(f"Hospital type breakdown failed: {e}")
        return []


def get_admission_stats(db: Session, state: str = None, disease: str = None) -> list[dict]:
    try:
        q = db.query(
            PatientAdmission.disease,
            func.count(PatientAdmission.id),
            func.avg(PatientAdmission.stay_days),
            func.avg(PatientAdmission.treatment_cost),
        )
        if state:
            q = q.filter(PatientAdmission.state == state)
        if disease:
            q = q.filter(PatientAdmission.disease == disease)
        rows = q.group_by(PatientAdmission.disease).order_by(func.count(PatientAdmission.id).desc()).limit(5).all()
        return [
            {
                "disease": r[0],
                "admission_count": r[1],
                "avg_stay_days": round(float(r[2] or 0), 1),
                "avg_cost": round(float(r[3] or 0), 2),
            }
            for r in rows
        ]
    except Exception as e:
        logger.warning(f"Admission stats failed: {e}")
        return []


def get_patient_context(patient_repo, patient_id: int) -> dict | None:
    try:
        if not patient_repo:
            return None
        p = patient_repo.get_by_id(patient_id)
        if not p:
            return None
        vax = patient_repo.get_vaccine_history(patient_id)
        travel = patient_repo.get_travel_history(patient_id)
        fam = patient_repo.get_family_history(patient_id)
        return {
            "patient_name": p.patient_name,
            "age": p.age,
            "blood_group": p.blood_group,
            "gender": p.gender,
            "state": p.state,
            "pre_existing_conditions": p.pre_existing_conditions or "None",
            "vaccines": [{"name": v.vaccine_name, "date": str(v.vaccination_date)[:10] if v.vaccination_date else None} for v in vax],
            "travel_history": [{"to": t.to_location, "purpose": t.purpose} for t in travel],
            "family_history": [{"relation": f.relationship, "condition": f.condition} for f in fam],
        }
    except Exception as e:
        logger.warning(f"Patient context failed: {e}")
        return None


def get_patient_demographics(db: Session, state: str = None) -> dict:
    try:
        q_age = db.query(func.avg(Patient.age))
        q_count = db.query(func.count(Patient.id))
        if state:
            q_age = q_age.filter(Patient.state == state)
            q_count = q_count.filter(Patient.state == state)
        return {"total_patients": q_count.scalar() or 0, "avg_age": round(float(q_age.scalar() or 0), 1)}
    except Exception as e:
        logger.warning(f"Patient demographics failed: {e}")
        return {}


def get_virus_context(db: Session, virus_name: str) -> dict | None:
    try:
        v = db.query(VirusRegistry).filter(VirusRegistry.virus_name == virus_name).first()
        if not v:
            return None
        return {
            "virus_name": v.virus_name,
            "fatality_rate": v.fatality_rate,
            "reproductive_rate": v.reproductive_rate,
            "incubation_period_days": v.incubation_period_days,
            "transmission_mode": v.transmission_mode,
            "vaccine_available": v.vaccine_available,
            "vaccine_effectiveness": v.vaccine_effectiveness,
            "treatment_available": v.treatment_available,
            "notes": v.notes,
        }
    except Exception as e:
        logger.warning(f"Virus context failed: {e}")
        return None


def get_virus_list(db: Session) -> list:
    try:
        viruses = db.query(VirusRegistry).order_by(VirusRegistry.virus_name).all()
        return [{"name": v.virus_name, "fatality": v.fatality_rate, "r0": v.reproductive_rate} for v in viruses]
    except Exception as e:
        logger.warning(f"Virus list failed: {e}")
        return []

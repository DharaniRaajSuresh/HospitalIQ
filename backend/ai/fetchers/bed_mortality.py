"""Bed and mortality SQL context fetchers."""
import logging

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.models import HospitalBed, MortalityRecord

logger = logging.getLogger(__name__)


def get_bed_stats(db: Session, bed_repo, state: str = None) -> dict:
    try:
        if not state:
            return bed_repo.get_summary_stats()
        result = db.query(
            func.sum(HospitalBed.total_beds).label("total"),
            func.sum(HospitalBed.available_beds).label("available"),
            func.avg(HospitalBed.occupancy_rate).label("avg_occupancy"),
        ).filter(HospitalBed.state == state).first()
        return {
            "state": state,
            "total_beds": int(result.total or 0) if result and result.total else 0,
            "available_beds": int(result.available or 0) if result and result.available else 0,
            "avg_occupancy_rate": round(float(result.avg_occupancy or 0), 2) if result and result.avg_occupancy else 0.0,
        }
    except Exception as e:
        logger.warning(f"Bed stats fetch failed: {e}")
        return {}


def get_bed_summary(db: Session, state: str = None) -> str:
    try:
        q = db.query(
            HospitalBed.ward_type,
            func.sum(HospitalBed.total_beds),
            func.sum(HospitalBed.available_beds),
            func.avg(HospitalBed.occupancy_rate),
        )
        if state:
            q = q.filter(HospitalBed.state == state)
        rows = q.group_by(HospitalBed.ward_type).all()
        if rows:
            parts = [
                f"{wt}: {int(tot):,} total, {int(avail):,} available ({occ:.1f}% occupancy)"
                if tot and avail and occ
                else f"{wt}: {int(tot):,} beds"
                for wt, tot, avail, occ in rows
            ]
            msg = " | ".join(parts)
            return f"{state}: {msg}" if state else msg
        return "No bed data available"
    except Exception as e:
        logger.warning(f"Bed summary failed: {e}")
        return "Bed data unavailable"


def get_bed_by_state(db: Session, state: str) -> list[dict]:
    try:
        rows = (
            db.query(
                HospitalBed.ward_type,
                func.sum(HospitalBed.total_beds),
                func.sum(HospitalBed.available_beds),
                func.count(func.distinct(HospitalBed.hospital_name)),
            )
            .filter(HospitalBed.state == state)
            .group_by(HospitalBed.ward_type)
            .all()
        )
        return [
            {
                "ward_type": wt or "General",
                "total_beds": int(tot or 0),
                "available_beds": int(avail or 0),
                "hospitals": int(hosps or 0),
            }
            for wt, tot, avail, hosps in rows
        ]
    except Exception as e:
        logger.warning(f"Bed by state failed: {e}")
        return []


def get_bed_by_district(db: Session, state: str) -> list[dict]:
    try:
        rows = (
            db.query(
                HospitalBed.district,
                func.sum(HospitalBed.total_beds),
                func.sum(HospitalBed.available_beds),
            )
            .filter(HospitalBed.state == state)
            .group_by(HospitalBed.district)
            .order_by(func.sum(HospitalBed.total_beds).desc())
            .limit(10)
            .all()
        )
        return [{"district": r[0], "total_beds": int(r[1] or 0), "available_beds": int(r[2] or 0)} for r in rows if r[0]]
    except Exception as e:
        logger.warning(f"Bed by district failed: {e}")
        return []


def get_bed_trends(db: Session, state: str = None) -> list[dict]:
    try:
        q = db.query(
            HospitalBed.recorded_year,
            HospitalBed.recorded_month,
            func.sum(HospitalBed.total_beds),
            func.sum(HospitalBed.available_beds),
        )
        if state:
            q = q.filter(HospitalBed.state == state)
        rows = (
            q.group_by(HospitalBed.recorded_year, HospitalBed.recorded_month)
            .order_by(HospitalBed.recorded_year, HospitalBed.recorded_month)
            .all()
        )
        return [{"year": r[0], "month": r[1], "total_beds": int(r[2] or 0), "available_beds": int(r[3] or 0)} for r in rows[-6:]]
    except Exception as e:
        logger.warning(f"Bed trends failed: {e}")
        return []


def get_mortality_stats(db: Session, mortality_repo, state: str = None, disease: str = None) -> dict:
    try:
        if not state and not disease:
            return mortality_repo.get_summary_stats()
        q = db.query(
            func.avg(MortalityRecord.death_rate).label("avg_rate"),
            func.max(MortalityRecord.death_rate).label("max_rate"),
            func.min(MortalityRecord.death_rate).label("min_rate"),
        )
        if state:
            q = q.filter(MortalityRecord.state == state)
        if disease:
            q = q.filter(MortalityRecord.cause_of_death == disease)
        result = q.first()
        return {
            "state": state,
            "cause": disease,
            "avg_death_rate": round(float(result.avg_rate or 0), 2) if result and result.avg_rate else 0.0,
            "max_death_rate": round(float(result.max_rate or 0), 2) if result and result.max_rate else 0.0,
            "min_death_rate": round(float(result.min_rate or 0), 2) if result and result.min_rate else 0.0,
            "unit": "per 100,000 population",
        }
    except Exception as e:
        logger.warning(f"Mortality stats failed: {e}")
        return {}


def get_mortality_summary(db: Session, state: str = None) -> str:
    try:
        q = db.query(func.sum(MortalityRecord.death_count), func.count(MortalityRecord.id.distinct()))
        if state:
            q = q.filter(MortalityRecord.state == state)
        totals = q.first()
        if totals and totals[0]:
            msg = f"Recorded {int(totals[0]):,} deaths across {totals[1]:,} records"
            return f"{msg} in {state}" if state else msg
        return "No mortality data available"
    except Exception as e:
        logger.warning(f"Mortality summary failed: {e}")
        return "Mortality data unavailable"


def get_mortality_by_cause(db: Session, state: str = None, disease: str = None, limit: int = 5) -> list[dict]:
    try:
        q = db.query(
            MortalityRecord.cause_of_death,
            func.sum(MortalityRecord.death_count),
            func.avg(MortalityRecord.death_rate),
        )
        if state:
            q = q.filter(MortalityRecord.state == state)
        if disease:
            q = q.filter(MortalityRecord.cause_of_death == disease)
        rows = q.group_by(MortalityRecord.cause_of_death).order_by(func.sum(MortalityRecord.death_count).desc()).limit(limit).all()
        return [{"cause": r[0], "total_deaths": int(r[1]), "avg_death_rate": round(float(r[2]), 2) if r[2] else 0} for r in rows]
    except Exception as e:
        logger.warning(f"Mortality by cause failed: {e}")
        return []


def get_mortality_by_district(db: Session, state: str) -> list[dict]:
    try:
        rows = (
            db.query(
                MortalityRecord.district,
                func.sum(MortalityRecord.death_count),
                func.avg(MortalityRecord.death_rate),
                func.max(MortalityRecord.risk_cluster),
            )
            .filter(MortalityRecord.state == state)
            .group_by(MortalityRecord.district)
            .order_by(func.sum(MortalityRecord.death_count).desc())
            .limit(15)
            .all()
        )
        return [
            {"district": r[0], "total_deaths": int(r[1] or 0), "avg_death_rate": round(float(r[2] or 0), 2), "risk_cluster": r[3]}
            for r in rows
        ]
    except Exception as e:
        logger.warning(f"Mortality by district failed: {e}")
        return []


def get_mortality_risk_clusters(db: Session, state: str) -> list[dict]:
    try:
        rows = (
            db.query(MortalityRecord.risk_cluster, func.count(MortalityRecord.district.distinct()))
            .filter(MortalityRecord.state == state)
            .group_by(MortalityRecord.risk_cluster)
            .all()
        )
        return [{"risk_cluster": r[0], "district_count": r[1]} for r in rows]
    except Exception as e:
        logger.warning(f"Mortality risk clusters failed: {e}")
        return []


def get_mortality_by_age_group(db: Session, state: str = None, disease: str = None) -> list[dict]:
    try:
        q = db.query(MortalityRecord.age_group, func.sum(MortalityRecord.death_count))
        if state:
            q = q.filter(MortalityRecord.state == state)
        if disease:
            q = q.filter(MortalityRecord.cause_of_death == disease)
        rows = q.group_by(MortalityRecord.age_group).order_by(MortalityRecord.age_group).all()
        return [{"age_group": r[0], "total_deaths": int(r[1] or 0)} for r in rows]
    except Exception as e:
        logger.warning(f"Mortality by age group failed: {e}")
        return []

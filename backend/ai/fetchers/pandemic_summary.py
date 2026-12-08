"""Pandemic outbreak and regional summary SQL context fetchers."""
import logging

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.models import DistrictSummary, PandemicOutbreak, StateSummary

logger = logging.getLogger(__name__)


def get_pandemic_summary(db: Session, state: str = None, disease: str = None) -> str:
    try:
        q = db.query(
            func.sum(PandemicOutbreak.confirmed_cases),
            func.sum(PandemicOutbreak.deaths),
            func.count(PandemicOutbreak.id),
        )
        if state:
            q = q.filter(PandemicOutbreak.state == state)
        if disease:
            q = q.filter(PandemicOutbreak.disease == disease)
        totals = q.first()
        if totals and totals[0]:
            msg = f"Pandemic data: {int(totals[0]):,} cases, {int(totals[1]):,} deaths across {totals[2]:,} records"
            if disease:
                msg = msg.replace("Pandemic data", f"Pandemic data for {disease}")
            if state:
                msg += f" in {state}"
            return msg
        return "No pandemic data available"
    except Exception as e:
        logger.warning(f"Pandemic summary failed: {e}")
        return "Pandemic data unavailable"


def get_pandemic_by_disease(db: Session, state: str = None, disease: str = None) -> list[dict]:
    try:
        q = db.query(
            PandemicOutbreak.disease,
            func.sum(PandemicOutbreak.confirmed_cases),
            func.sum(PandemicOutbreak.deaths),
            func.avg(PandemicOutbreak.reproduction_rate),
            func.avg(PandemicOutbreak.case_fatality_rate),
        )
        if state:
            q = q.filter(PandemicOutbreak.state == state)
        if disease:
            q = q.filter(PandemicOutbreak.disease == disease)
        rows = q.group_by(PandemicOutbreak.disease).order_by(func.sum(PandemicOutbreak.confirmed_cases).desc()).all()
        return [
            {
                "disease": r[0],
                "total_cases": int(r[1] or 0),
                "total_deaths": int(r[2] or 0),
                "avg_r0": round(float(r[3] or 0), 2),
                "avg_cfr": round(float(r[4] or 0), 2),
            }
            for r in rows
        ]
    except Exception as e:
        logger.warning(f"Pandemic by disease failed: {e}")
        return []


def get_state_summary(db: Session, state: str) -> dict:
    try:
        s = db.query(StateSummary).filter(StateSummary.state == state).first()
        if not s:
            return {}
        return {
            "state": s.state,
            "hospitals": s.distinct_hospitals,
            "total_beds": s.total_beds,
            "avg_success_rate": s.avg_success_rate,
            "best_hospital": s.best_hospital,
            "total_deaths": s.total_deaths,
            "common_causes": s.common_causes,
            "avg_occupancy": s.avg_occupancy,
        }
    except Exception as e:
        logger.warning(f"State summary failed: {e}")
        return {}


def get_district_summaries(db: Session, state: str) -> list[dict]:
    try:
        rows = (
            db.query(DistrictSummary)
            .filter(DistrictSummary.state == state)
            .order_by(DistrictSummary.total_deaths.desc())
            .limit(10)
            .all()
        )
        return [
            {
                "district": r.district,
                "hospitals": r.hospitals,
                "total_beds": r.total_beds,
                "total_deaths": r.total_deaths,
                "avg_score": r.avg_score,
            }
            for r in rows
        ]
    except Exception as e:
        logger.warning(f"District summaries failed: {e}")
        return []

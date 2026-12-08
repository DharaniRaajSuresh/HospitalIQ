"""Prediction service — ML bed/mortality inference with DB-trend fallbacks and audit logging."""
import logging
from datetime import UTC, datetime

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app_state import loaded_predictors, normalize_state
from backend.models import HospitalBed, MortalityRecord, PredictionLog
from backend.predictors.risk_utils import assign_risk_level

logger = logging.getLogger(__name__)

MONTH_ABBRS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def log_prediction(db: Session, module: str, params: dict, source: str) -> None:
    try:
        db.add(
            PredictionLog(
                module=module,
                input_params=params,
                prediction_result={"source": source},
                model_version=f"{module}_v1",
                response_time_ms=0,
                created_at=datetime.now(UTC),
            )
        )
        db.commit()
    except Exception as e:
        logger.warning("Prediction log failed: %s", e)
        db.rollback()


def _db_bed_trend_fallback(
    db_data: list,
    state: str,
    ward_type: str,
    months_ahead: int,
    start_year: int,
    start_month: int,
) -> dict:
    if db_data[-1][2] is None or db_data[-1][3] is None:
        raise HTTPException(status_code=404, detail="Incomplete historical data for this state/ward")
    base_available = db_data[-1][2]
    base_total = db_data[-1][3]
    trend = 0.0
    if len(db_data) >= 3:
        if any(r[2] is None for r in db_data[-3:]):
            raise HTTPException(status_code=404, detail="Incomplete historical data for trend calculation")
        recent = [r[2] for r in db_data[-3:]]
        trend = (recent[-1] - recent[0]) / max(len(recent) - 1, 1)

    forecasts = []
    for i in range(months_ahead):
        predicted = max(0, round(base_available + trend * (i + 1)))
        month_idx = ((start_month - 1 + i) % 12) + 1
        year_val = start_year + (start_month - 1 + i) // 12
        forecasts.append({
            "month": MONTH_ABBRS[month_idx],
            "year": year_val,
            "predicted_beds": predicted,
            "available_beds": predicted,
            "occupancy_rate": round(max(0, 1 - predicted / max(base_total, 1)), 2),
        })
    return {"state": state, "ward_type": ward_type, "forecast": forecasts, "status": "db_trend"}


def forecast_beds(
    state: str,
    ward_type: str,
    months_ahead: int,
    year: int | None,
    db: Session,
    predictors: dict | None = None,
) -> dict:
    normalized_state = normalize_state(state)
    start_year = year if year else datetime.now().year
    start_month = 1 if year else datetime.now().month

    db_data = (
        db.query(
            HospitalBed.recorded_month,
            HospitalBed.recorded_year,
            func.avg(HospitalBed.available_beds),
            func.avg(HospitalBed.total_beds),
            func.avg(HospitalBed.occupancy_rate),
        )
        .filter(HospitalBed.state == normalized_state, HospitalBed.ward_type == ward_type)
        .group_by(HospitalBed.recorded_year, HospitalBed.recorded_month)
        .order_by(HospitalBed.recorded_year, HospitalBed.recorded_month)
        .all()
    )

    registry = predictors if predictors is not None else loaded_predictors
    try:
        if "bed" in registry:
            result = registry["bed"].predict({
                "state": normalized_state,
                "ward_type": ward_type,
                "months_ahead": months_ahead,
                "start_year": start_year,
                "start_month": start_month,
            })
            resp = {
                "state": normalized_state,
                "ward_type": ward_type,
                "forecast": result if isinstance(result, list) else [result],
                "status": "ml_model",
            }
            log_prediction(
                db,
                "beds",
                {"state": normalized_state, "ward_type": ward_type, "months_ahead": months_ahead, "year": start_year},
                "ml_model",
            )
            return resp
    except Exception as e:
        logger.error(f"Bed prediction error: {e}")

    if db_data:
        resp = _db_bed_trend_fallback(db_data, normalized_state, ward_type, months_ahead, start_year, start_month)
        log_prediction(
            db,
            "beds",
            {"state": normalized_state, "ward_type": ward_type, "months_ahead": months_ahead, "year": start_year},
            "db_trend",
        )
        return resp

    raise HTTPException(status_code=404, detail="Bed predictor unavailable and no historical data for this state/ward")


def predict_mortality_risk(
    district: str,
    age_group: str,
    cause: str,
    year: int | None,
    month: int,
    db: Session,
    predictors: dict | None = None,
) -> dict:
    resolved_year = year or datetime.now().year
    registry = predictors if predictors is not None else loaded_predictors
    try:
        if "mortality" in registry:
            result = registry["mortality"].predict({
                "district": district,
                "age_group": age_group,
                "cause": cause,
                "year": resolved_year,
                "month": month,
            })
            resp = {"district": district, "age_group": age_group, "cause": cause, "result": result, "status": "ml_model"}
            log_prediction(db, "mortality", {"district": district, "age_group": age_group, "cause": cause}, "ml_model")
            return resp
    except Exception as e:
        logger.error(f"Mortality model error: {e}")

    db_avg = (
        db.query(func.avg(MortalityRecord.death_rate))
        .filter(
            MortalityRecord.district == district,
            MortalityRecord.age_group == age_group,
            MortalityRecord.cause_of_death == cause,
        )
        .scalar()
    )
    if db_avg is None:
        raise HTTPException(status_code=404, detail="Mortality predictor unavailable and no historical data for this district/age/cause")

    death_rate = float(db_avg)
    risk = assign_risk_level(death_rate)
    resp = {
        "district": district,
        "age_group": age_group,
        "cause": cause,
        "result": {
            "district": district,
            "age_group": age_group,
            "cause": cause,
            "year": resolved_year,
            "month": month,
            "month_name": MONTH_ABBRS[month] if 0 < month < 13 else "Jun",
            "predicted_death_rate": round(death_rate, 2),
            "risk_level": risk,
            "unit": "per 100,000 population",
        },
        "status": "db_grounded",
    }
    log_prediction(db, "mortality", {"district": district, "age_group": age_group, "cause": cause}, "db_grounded")
    return resp

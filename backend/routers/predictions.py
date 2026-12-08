"""Prediction endpoints: beds, mortality."""
from fastapi import APIRouter, Depends, Query

from backend.auth import require_user
from backend.database import get_db
from backend.services.prediction_service import forecast_beds, predict_mortality_risk

router = APIRouter(tags=["Predictions"], prefix="/api/v1/predict")


@router.post("/beds")
async def predict_beds(
    state: str,
    ward_type: str,
    months_ahead: int = 3,
    year: int = Query(None),
    db=Depends(get_db),
    user=Depends(require_user),
):
    return forecast_beds(state, ward_type, months_ahead, year, db)


@router.post("/mortality")
async def predict_mortality(
    district: str,
    age_group: str,
    cause: str,
    year: int | None = None,
    month: int = 6,
    db=Depends(get_db),
    _=Depends(require_user),
):
    return predict_mortality_risk(district, age_group, cause, year, month, db)

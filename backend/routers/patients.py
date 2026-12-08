"""Patient records and personalized pandemic risk endpoints."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.auth import require_user
from backend.database import get_db
from backend.models import User
from backend.services.patient_risk_service import (
    assess_patient_risk,
    get_patient_detail,
    list_patients_paginated,
    list_tracked_viruses,
)

router = APIRouter(prefix="/api/v1/patients", tags=["patients"])


@router.get("/")
def list_patients(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    state: str = None,
    search: str = None,
    db: Session = Depends(get_db),
    _: User = Depends(require_user),
):
    return list_patients_paginated(skip, limit, state, search, db)


@router.get("/{patient_id}")
def get_patient(
    patient_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_user),
):
    return get_patient_detail(patient_id, db)


@router.get("/{patient_id}/risk")
def predict_patient_risk(
    patient_id: int,
    virus_name: str = Query(...),
    db: Session = Depends(get_db),
    _: User = Depends(require_user),
):
    return assess_patient_risk(patient_id, virus_name, db)


@router.get("/viruses/list")
def list_viruses(db: Session = Depends(get_db), _: User = Depends(require_user)):
    return list_tracked_viruses(db)

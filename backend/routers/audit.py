"""Pipeline audit endpoint — delegates to audit_service."""
from fastapi import APIRouter, Depends

from backend.auth import require_user
from backend.database import get_db
from backend.services.audit_service import MODEL_CLASSIFICATION, PIPELINE_INTERVENTIONS, build_pipeline_audit

router = APIRouter(tags=["Audit"], prefix="/api/v1")

__all__ = ["MODEL_CLASSIFICATION", "PIPELINE_INTERVENTIONS", "pipeline_audit", "router"]


@router.get("/health/audit")
async def pipeline_audit(db=Depends(get_db), _=Depends(require_user)):
    """Returns a comprehensive audit of the ML pipeline."""
    return build_pipeline_audit(db)

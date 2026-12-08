"""Global search endpoint across patients and hospitals."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.auth import require_user
from backend.database import get_db
from backend.models import User
from backend.services.search_service import search_entities

router = APIRouter(prefix="/api/v1", tags=["search"])


@router.get("/search")
def global_search(
    q: str = Query("", min_length=1, max_length=200),
    limit: int = Query(8, ge=1, le=50),
    db: Session = Depends(get_db),
    _: User = Depends(require_user),
):
    return search_entities(q, limit, db)

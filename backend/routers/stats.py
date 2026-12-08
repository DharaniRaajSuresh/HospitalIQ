"""Stats endpoint."""
from fastapi import APIRouter, Depends

from backend.auth import get_current_user
from backend.database import get_db
from backend.models import User
from backend.services.stats_service import get_system_stats

router = APIRouter(tags=["Analytics"], prefix="/api/v1")


@router.get("/stats")
async def get_stats(db=Depends(get_db), _: User | None = Depends(get_current_user)):
    return get_system_stats(db)

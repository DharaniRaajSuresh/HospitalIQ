"""Location, district, locality, and hospital ranking HTTP endpoints."""
from fastapi import APIRouter, Depends

from backend.auth import get_current_user
from backend.database import get_db
from backend.models import User
from backend.services.location_service import (
    get_all_districts as fetch_all_districts,
)
from backend.services.location_service import (
    get_district_list as fetch_district_list,
)
from backend.services.location_service import (
    get_hospital_distribution as fetch_hospital_distribution,
)
from backend.services.location_service import (
    get_hospital_rankings as fetch_hospital_rankings,
)
from backend.services.location_service import (
    get_localities as fetch_localities,
)
from backend.services.location_service import (
    get_location_stats as fetch_location_stats,
)
from backend.services.location_service import (
    list_districts as fetch_districts,
)
from backend.services.location_service import (
    list_states as fetch_states,
)

router = APIRouter(tags=["Locations"], prefix="/api/v1")


@router.get("/districts")
async def get_districts(db=Depends(get_db), user: User | None = Depends(get_current_user)):
    return fetch_districts(db)


@router.get("/states")
async def get_states(db=Depends(get_db), user: User | None = Depends(get_current_user)):
    return fetch_states(db)


@router.get("/locations/stats")
async def get_location_stats(
    state: str = None,
    district: str = None,
    db=Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    return fetch_location_stats(state, district, db)


@router.get("/locations/district-list")
async def get_district_list(
    state: str,
    db=Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    return fetch_district_list(state, db)


@router.get("/locations/districts/all")
async def get_all_districts(db=Depends(get_db), user: User | None = Depends(get_current_user)):
    """Returns all pre-computed district summaries instantly."""
    return fetch_all_districts(db)


@router.get("/locations/localities")
async def get_localities(
    district: str,
    db=Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    return fetch_localities(district, db)


@router.get("/hospitals/rankings")
async def get_hospital_rankings(
    disease: str = None,
    hospital_type: str = None,
    limit: int = -1,
    offset: int = 0,
    db=Depends(get_db),
    user: User | None = Depends(get_current_user),
):
    return fetch_hospital_rankings(disease, hospital_type, limit, offset, db)


@router.get("/hospitals/distribution")
async def get_hospital_distribution(db=Depends(get_db), user: User | None = Depends(get_current_user)):
    return fetch_hospital_distribution(db)

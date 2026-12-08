"""Location, district summary, locality approximation, and hospital ranking service."""
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app_state import normalize_state
from backend.core.ttl_cache import TTLCache
from backend.models import DistrictSummary, HospitalBed, HospitalOutcome, MortalityRecord, StateSummary

_location_cache: TTLCache = TTLCache(default_ttl=300.0)

LOCALITY_MAP = {
    "Chennai": ["T.Nagar", "Adyar", "Velachery", "Anna Nagar", "Porur", "Guindy", "Tambaram", "Chromepet"],
    "Mumbai": ["Andheri", "Bandra", "Dadar", "Borivali", "Thane", "Navi Mumbai", "Kurla", "Malad"],
    "Bangalore": ["Koramangala", "Indiranagar", "Whitefield", "JP Nagar", "Malleshwaram", "Marathahalli", "Electronic City", "Yeshwanthpur"],
    "Hyderabad": ["Gachibowli", "Hitech City", "Banjara Hills", "Jubilee Hills", "Kukatpally", "Secunderabad", "Malakpet", "Ameerpet"],
    "Kolkata": ["Salt Lake", "New Town", "Dum Dum", "Howrah", "Ballygunge", "Park Street", "Alipore", "Behala"],
    "Delhi": ["Dwarka", "Rohini", "Saket", "Lajpat Nagar", "Karol Bagh", "Connaught Place", "Pitampura", "Shahdara"],
    "Pune": ["Kothrud", "Hinjewadi", "Baner", "Hadapsar", "Shivajinagar", "Camp", "Pimpri", "Chinchwad"],
    "Ahmedabad": ["Navrangpura", "Satellite", "Maninagar", "Vastrapur", "Bodakdev", "Paldi", "Naranpura", "Shahibaug"],
    "Jaipur": ["Vaishali Nagar", "Malviya Nagar", "Mansarovar", "Bani Park", "C-Scheme", "Sodala", "Jhotwara", "Tonk Road"],
    "Lucknow": ["Gomti Nagar", "Hazratganj", "Aliganj", "Indira Nagar", "Mahanagar", "Aminabad", "Chowk", "Lalbagh"],
}

HOSPITAL_TYPE_FILTER_MAP = {"Government": "Govt", "Private": "Private", "NGO": "NGO", "Trust": "Trust"}


def list_districts(db: Session) -> list[dict]:
    cached = _location_cache.get("districts")
    if cached is not None:
        return cached
    records = db.query(MortalityRecord.district, MortalityRecord.state).distinct().order_by(MortalityRecord.district).all()
    result = [{"district": r.district, "state": r.state} for r in records]
    _location_cache.set("districts", result)
    return result


def list_states(db: Session) -> list[str]:
    cached = _location_cache.get("states")
    if cached is not None:
        return cached
    records = db.query(MortalityRecord.state).distinct().order_by(MortalityRecord.state).all()
    result = [r.state for r in records]
    _location_cache.set("states", result)
    return result


def _serialize_state_summary(row: StateSummary, state: str | None) -> dict:
    return {
        "state": state or "All India",
        "district": None,
        "hospitals": {
            "total": row.distinct_hospitals,
            "records": row.hosp_records,
            "total_beds": row.total_beds,
            "avg_success_rate": row.avg_success_rate,
            "avg_score": row.avg_score,
            "fatality_rate": row.fatality_rate,
            "best_hospital": row.best_hospital,
        },
        "mortality": {
            "total_records": row.mort_records,
            "avg_death_rate": row.avg_death_rate,
            "total_deaths": row.total_deaths,
            "total_population": row.total_population,
            "common_causes": row.common_causes or [],
        },
        "beds": {
            "total_beds": row.total_beds,
            "avg_occupancy": row.avg_occupancy,
        },
    }


def _compute_live_location_stats(state: str | None, district: str | None, db: Session) -> dict:
    bed_filter, mort_filter, hosp_filter = [], [], []
    if state:
        bed_filter.append(HospitalBed.state == state)
        mort_filter.append(MortalityRecord.state == state)
        hosp_filter.append(HospitalOutcome.state == state)
    if district:
        bed_filter.append(HospitalBed.district == district)
        mort_filter.append(MortalityRecord.district == district)
        hosp_filter.append(HospitalOutcome.district == district)

    hq = db.query(
        func.count(HospitalOutcome.id),
        func.avg(HospitalOutcome.success_rate),
        func.avg(HospitalOutcome.hospital_score),
        func.count(HospitalOutcome.hospital_id.distinct()),
    )
    if hosp_filter:
        hq = hq.filter(*hosp_filter)
    hr = hq.first()
    hosp_count, avg_success, avg_score, distinct_hospitals = (
        hr[0] or 0, float(hr[1] or 0), float(hr[2] or 0), int(hr[3] or 0)
    )

    bsq = db.query(HospitalBed.hospital_name, func.max(HospitalBed.total_beds).label("beds"))
    if bed_filter:
        bsq = bsq.filter(*bed_filter)
    total_beds = sum(r[1] or 0 for r in bsq.group_by(HospitalBed.hospital_name).all())

    bq = db.query(
        HospitalOutcome.hospital_name,
        HospitalOutcome.hospital_type,
        HospitalOutcome.hospital_score,
        HospitalOutcome.success_rate,
        HospitalOutcome.district,
    )
    if hosp_filter:
        bq = bq.filter(*hosp_filter)
    best = bq.order_by(HospitalOutcome.hospital_score.desc()).first()
    best_hosp = (
        {
            "name": best.hospital_name,
            "type": best.hospital_type,
            "score": round(float(best.hospital_score or 0), 1),
            "success_rate": round(float(best.success_rate or 0), 1),
            "district": best.district,
        }
        if best
        else None
    )

    mq = db.query(func.count(MortalityRecord.id), func.avg(MortalityRecord.death_rate), func.sum(MortalityRecord.death_count))
    if mort_filter:
        mq = mq.filter(*mort_filter)
    mr = mq.first()
    mort_count, avg_death_rate, total_deaths = (mr[0] or 0, float(mr[1] or 0), int(mr[2] or 0))

    pq = db.query(MortalityRecord.district, func.max(MortalityRecord.population).label("pop"))
    if mort_filter:
        pq = pq.filter(*mort_filter)
    total_pop = sum(r[1] or 0 for r in pq.group_by(MortalityRecord.district).all())

    cq = db.query(MortalityRecord.cause_of_death, func.sum(MortalityRecord.death_count).label("total"))
    if mort_filter:
        cq = cq.filter(*mort_filter)
    causes = cq.group_by(MortalityRecord.cause_of_death).order_by(func.sum(MortalityRecord.death_count).desc()).limit(5).all()

    avg_occupancy = float(db.query(func.avg(HospitalBed.occupancy_rate)).filter(*bed_filter).first()[0] or 0)
    fatality_rate = round(100 - avg_success, 1) if avg_success > 1 else round((1 - avg_success) * 100, 1)

    return {
        "state": state or district or "All India",
        "district": district,
        "hospitals": {
            "total": distinct_hospitals,
            "records": hosp_count,
            "total_beds": total_beds,
            "avg_success_rate": round(avg_success, 1),
            "avg_score": round(avg_score, 1),
            "fatality_rate": fatality_rate,
            "best_hospital": best_hosp,
        },
        "mortality": {
            "total_records": mort_count,
            "avg_death_rate": round(avg_death_rate, 2),
            "total_deaths": total_deaths,
            "total_population": total_pop,
            "common_causes": [{"cause": c[0], "deaths": int(c[1])} for c in causes],
        },
        "beds": {
            "total_beds": total_beds,
            "avg_occupancy": round(avg_occupancy, 1),
        },
    }


def get_location_stats(state: str | None, district: str | None, db: Session) -> dict:
    if state:
        state = normalize_state(state)

    if not district:
        row = db.query(StateSummary).filter(StateSummary.state == (state or None)).first()
        if row:
            return _serialize_state_summary(row, state)

    cache_key = f"loc_stats:{state or ''}:{district or ''}"
    cached = _location_cache.get(cache_key)
    if cached is not None:
        return cached

    result = _compute_live_location_stats(state, district, db)
    _location_cache.set(cache_key, result)
    return result


def _serialize_district_summary(row: DistrictSummary, include_state: bool = False) -> dict:
    item = {
        "district": row.district,
        "hospitals": row.hospitals,
        "records": row.records,
        "total_beds": row.total_beds,
        "avg_score": row.avg_score,
        "success_rate": row.success_rate,
        "fatality_rate": row.fatality_rate,
        "avg_death_rate": row.avg_death_rate,
        "total_deaths": row.total_deaths,
        "population": row.population,
    }
    if include_state:
        return {"state": row.state, **item}
    return item


def get_district_list(state: str, db: Session) -> list[dict]:
    cache_key = f"district_list:{state}"
    cached = _location_cache.get(cache_key)
    if cached is not None:
        return cached

    normalized = normalize_state(state)
    rows = db.query(DistrictSummary).filter(DistrictSummary.state == normalized).all()
    if rows:
        districts = [_serialize_district_summary(r) for r in rows]
        districts.sort(key=lambda x: x["avg_score"], reverse=True)
        _location_cache.set(cache_key, districts)
        return districts

    mort_rows = (
        db.query(
            MortalityRecord.district,
            func.avg(MortalityRecord.death_rate),
            func.sum(MortalityRecord.death_count),
            func.max(MortalityRecord.population),
        )
        .filter(MortalityRecord.state == normalized)
        .group_by(MortalityRecord.district)
        .all()
    )
    bsq = (
        db.query(
            HospitalBed.district,
            HospitalBed.hospital_name,
            func.max(HospitalBed.total_beds).label("max_beds"),
        )
        .filter(HospitalBed.state == normalized)
        .group_by(HospitalBed.district, HospitalBed.hospital_name)
        .subquery()
    )
    bed_rows = (
        db.query(
            bsq.c.district,
            func.count(bsq.c.hospital_name),
            func.sum(bsq.c.max_beds),
            func.count(bsq.c.hospital_name.distinct()),
        )
        .group_by(bsq.c.district)
        .all()
    )
    score_rows = (
        db.query(
            HospitalOutcome.district,
            func.avg(HospitalOutcome.hospital_score),
            func.avg(HospitalOutcome.success_rate),
        )
        .filter(HospitalOutcome.state == normalized)
        .group_by(HospitalOutcome.district)
        .all()
    )

    hosp_map = {
        (r.district or ""): {
            "hospitals": int(r[3] or 0),
            "records": int(r[1] or 0),
            "total_beds": int(r[2] or 0),
            "avg_score": 0,
            "success_rate": 0,
            "fatality_rate": 0,
        }
        for r in bed_rows
    }
    for r in score_rows:
        key = r.district or ""
        if key in hosp_map:
            hosp_map[key]["avg_score"] = round(float(r[1] or 0), 1) if r[1] else 0
            hosp_map[key]["success_rate"] = round(float(r[2] or 0), 1) if r[2] else 0
            hosp_map[key]["fatality_rate"] = round(100 - float(r[2] or 0), 1) if r[2] else 0

    districts = []
    for r in mort_rows:
        h = hosp_map.get(r.district or "Unknown", {})
        districts.append({
            "district": r.district or "Unknown",
            "hospitals": h.get("hospitals", 0),
            "records": h.get("records", 0),
            "total_beds": h.get("total_beds", 0),
            "avg_score": h.get("avg_score", 0),
            "success_rate": h.get("success_rate", 0),
            "fatality_rate": h.get("fatality_rate", 0),
            "avg_death_rate": round(float(r[1] or 0), 2),
            "total_deaths": int(r[2] or 0),
            "population": int(r[3] or 0),
        })
    districts.sort(key=lambda x: x["avg_score"], reverse=True)
    _location_cache.set(cache_key, districts)
    return districts


def get_all_districts(db: Session) -> list[dict]:
    cached = _location_cache.get("all_districts")
    if cached is not None:
        return cached
    rows = db.query(DistrictSummary).all()
    results = [_serialize_district_summary(r, include_state=True) for r in rows]
    _location_cache.set("all_districts", results)
    return results


def get_localities(district: str, db: Session) -> list[dict]:
    hosp_counts = db.query(func.count(HospitalOutcome.id)).filter(HospitalOutcome.district == district).scalar() or 0
    mort_avg = db.query(func.avg(MortalityRecord.death_rate)).filter(MortalityRecord.district == district).scalar() or 0
    localities = LOCALITY_MAP.get(
        district,
        [f"{district} North", f"{district} South", f"{district} East", f"{district} West", f"{district} Central"],
    )
    denom = sum(range(1, len(localities) + 1))
    results = []
    for i, loc in enumerate(localities):
        share = (i + 1) / denom
        results.append({
            "locality": loc,
            "hospitals": max(1, round(hosp_counts * share)),
            "estimated_beds": max(10, round(hosp_counts * 20 * share)),
            "death_rate": round(float(mort_avg or 0), 2),
            "population_served": round(hosp_counts * 5000 * share),
            "score": round(70.0 + (i / max(len(localities) - 1, 1)) * 15, 1),
            "bed_occupancy": round(75.0 + (i % 3) * 5, 1),
        })
    results.sort(key=lambda x: x["score"], reverse=True)
    return results


def get_hospital_rankings(
    disease: str | None,
    hospital_type: str | None,
    limit: int,
    offset: int,
    db: Session,
) -> dict:
    q = db.query(
        HospitalOutcome.hospital_id,
        HospitalOutcome.hospital_name,
        HospitalOutcome.state,
        HospitalOutcome.district,
        HospitalOutcome.hospital_type,
        HospitalOutcome.disease,
        HospitalOutcome.success_rate,
        HospitalOutcome.rating,
        HospitalOutcome.total_beds,
        HospitalOutcome.avg_stay_days,
        HospitalOutcome.accreditation,
        HospitalOutcome.specialist_count,
    )
    if disease:
        q = q.filter(HospitalOutcome.disease == disease)
    if hospital_type:
        q = q.filter(HospitalOutcome.hospital_type == HOSPITAL_TYPE_FILTER_MAP.get(hospital_type))

    total = q.count()
    q = q.order_by(HospitalOutcome.success_rate.desc())
    if limit > 0:
        q = q.limit(limit)
    if offset > 0:
        q = q.offset(offset)

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "results": [
            {
                "hospital_id": r.hospital_id,
                "hospital_name": r.hospital_name,
                "state": r.state,
                "district": r.district,
                "hospital_type": r.hospital_type,
                "disease": r.disease,
                "success_rate": round(r.success_rate, 1) if r.success_rate else 0,
                "rating": round(r.rating, 1) if r.rating else 0,
                "total_beds": r.total_beds or 0,
                "avg_stay_days": round(r.avg_stay_days, 1) if r.avg_stay_days else 0,
                "accreditation": r.accreditation or "None",
                "specialist_count": r.specialist_count or 0,
            }
            for r in q.all()
        ],
    }


def get_hospital_distribution(db: Session) -> dict[str, int]:
    cached = _location_cache.get("hosp_distribution")
    if cached is not None:
        return cached

    rows = db.query(HospitalOutcome.hospital_type, func.count(HospitalOutcome.id)).group_by(
        HospitalOutcome.hospital_type
    ).all()

    dist: dict[str, int] = {}
    for hospital_type, count in rows:
        label = hospital_type or "Unknown"
        if label in ("Govt", "Government"):
            dist["Government"] = dist.get("Government", 0) + count
        elif label == "Private":
            dist["Private"] = dist.get("Private", 0) + count
        else:
            dist["Trust/Other"] = dist.get("Trust/Other", 0) + count

    _location_cache.set("hosp_distribution", dist)
    return dist

"""Pandemic repository — SQL aggregations for outbreak metrics, capacity, and R0 history."""
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.models import HospitalBed, HospitalOutcome, MortalityRecord, PandemicOutbreak

MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def fetch_outbreak_totals(disease: str, state: str | None, db: Session) -> dict:
    q = db.query(
        func.sum(PandemicOutbreak.confirmed_cases),
        func.sum(PandemicOutbreak.deaths),
        func.sum(PandemicOutbreak.recovered),
        func.sum(PandemicOutbreak.active_cases),
        func.sum(PandemicOutbreak.bed_demand),
        func.sum(PandemicOutbreak.icu_demand),
        func.sum(PandemicOutbreak.ventilator_demand),
        func.avg(PandemicOutbreak.reproduction_rate),
        func.avg(PandemicOutbreak.case_fatality_rate),
    ).filter(PandemicOutbreak.disease == disease)
    if state:
        q = q.filter(PandemicOutbreak.state == state)
    od = q.first()
    if not od:
        return {}
    return {
        "total_confirmed": int(od[0] or 0),
        "total_deaths": int(od[1] or 0),
        "total_recovered": int(od[2] or 0),
        "total_active": int(od[3] or 0),
        "total_bed_demand": int(od[4] or 0),
        "total_icu_demand": int(od[5] or 0),
        "total_vent_demand": int(od[6] or 0),
        "avg_r0": round(float(od[7] or 0), 2),
        "avg_cfr": round(float(od[8] or 0), 2),
    }


def fetch_monthly_series(disease: str, state: str | None, db: Session) -> list[dict]:
    q = db.query(
        PandemicOutbreak.year,
        PandemicOutbreak.month,
        func.sum(PandemicOutbreak.confirmed_cases),
        func.sum(PandemicOutbreak.deaths),
        func.sum(PandemicOutbreak.recovered),
        func.sum(PandemicOutbreak.bed_demand),
        func.sum(PandemicOutbreak.icu_demand),
    ).filter(PandemicOutbreak.disease == disease)
    if state:
        q = q.filter(PandemicOutbreak.state == state)
    rows = q.group_by(PandemicOutbreak.year, PandemicOutbreak.month).order_by(
        PandemicOutbreak.year, PandemicOutbreak.month
    ).all()
    return [
        {
            "month": f"{MONTH_NAMES[r.month - 1]} {r.year}",
            "year": r.year,
            "month_num": r.month,
            "confirmed_cases": int(r[2] or 0),
            "deaths": int(r[3] or 0),
            "recovered": int(r[4] or 0),
            "bed_demand": int(r[5] or 0),
            "icu_demand": int(r[6] or 0),
        }
        for r in rows
    ]


def fetch_capacity(state: str | None, db: Session) -> dict:
    bf = [HospitalBed.state == state] if state else []
    subq = (
        db.query(
            HospitalBed.hospital_name,
            HospitalBed.ward_type,
            func.max(HospitalBed.total_beds).label("max_beds"),
            func.max(HospitalBed.available_beds).label("max_avail"),
        )
        .filter(*bf)
        .group_by(HospitalBed.hospital_name, HospitalBed.ward_type)
        .subquery()
    )
    cr = db.query(func.sum(subq.c.max_beds), func.sum(subq.c.max_avail)).first()
    cur_total, cur_available = int(cr[0] or 0), int(cr[1] or 0)
    hospital_count = int(db.query(func.count(HospitalBed.hospital_name.distinct())).filter(*bf).first()[0] or 0)
    cur_occupancy = float(db.query(func.avg(HospitalBed.occupancy_rate)).filter(*bf).first()[0] or 0)
    icu_q = db.query(func.sum(HospitalOutcome.icu_beds))
    if state:
        icu_q = icu_q.filter(HospitalOutcome.state == state)
    total_icu_capacity = int(icu_q.scalar() or 0) or int(cur_total * 0.15)
    return {
        "total": cur_total,
        "available": cur_available,
        "occupancy": cur_occupancy,
        "icu": total_icu_capacity,
        "hospitals": hospital_count,
    }


def fetch_yearly_r0(disease: str, state: str | None, db: Session) -> list[dict]:
    q = db.query(
        PandemicOutbreak.year,
        func.avg(PandemicOutbreak.reproduction_rate),
        func.avg(PandemicOutbreak.case_fatality_rate),
        func.sum(PandemicOutbreak.confirmed_cases),
    ).filter(PandemicOutbreak.disease == disease)
    if state:
        q = q.filter(PandemicOutbreak.state == state)
    rows = q.group_by(PandemicOutbreak.year).order_by(PandemicOutbreak.year).all()
    return [
        {
            "year": r[0],
            "avg_r0": round(float(r[1] or 0), 2),
            "avg_cfr": round(float(r[2] or 0), 2),
            "total_cases": int(r[3] or 0),
        }
        for r in rows
    ]


def fetch_district_population(district: str, db: Session) -> int:
    pop_val = db.query(func.avg(MortalityRecord.population)).filter(MortalityRecord.district == district).scalar()
    return int(pop_val) if pop_val else 1_000_000


def fetch_fallback_at_risk_hospitals(state: str | None, db: Session) -> list[dict]:
    q = db.query(
        HospitalOutcome.hospital_name,
        HospitalOutcome.district,
        HospitalOutcome.total_beds,
        HospitalOutcome.hospital_type,
        HospitalOutcome.icu_beds,
        HospitalOutcome.specialist_count,
    )
    if state:
        q = q.filter(HospitalOutcome.state == state)
    return [
        {
            "name": r.hospital_name,
            "district": r.district,
            "beds": r.total_beds or 0,
            "type": r.hospital_type,
            "icu_beds": r.icu_beds or 0,
            "specialists": r.specialist_count or 0,
        }
        for r in q.filter(HospitalOutcome.total_beds < 50).distinct().limit(10).all()
    ]

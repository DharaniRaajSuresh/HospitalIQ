"""Pandemic scenario coordinator — orchestrates repository queries, ML predictors, and policy."""
import logging

from fastapi import HTTPException
from sqlalchemy.orm import Session

from backend.app_state import loaded_predictors, normalize_state
from backend.repositories.pandemic_repository import (
    MONTH_NAMES,
    fetch_capacity,
    fetch_district_population,
    fetch_fallback_at_risk_hospitals,
    fetch_monthly_series,
    fetch_outbreak_totals,
    fetch_yearly_r0,
)
from backend.services.pandemic_policy import (
    DISEASE_DEFAULT_R0,
    DISEASE_INFO,
    DISEASE_MAP,
    DISEASE_TO_CAUSE,
    build_manual_r0_scenario,
    compute_risk_score,
    evaluate_lockdown_ml,
    format_detailed_recommendations,
    generate_recommendations,
    risk_level_to_verdict,
)

logger = logging.getLogger(__name__)

__all__ = [
    "DISEASE_INFO",
    "DISEASE_DEFAULT_R0",
    "DISEASE_TO_CAUSE",
    "DISEASE_MAP",
    "MONTH_NAMES",
    "fetch_outbreak_totals",
    "fetch_monthly_series",
    "fetch_capacity",
    "fetch_yearly_r0",
    "predict_beds",
    "predict_mortality",
    "predict_hospital_risk",
    "compute_projections",
    "compute_risk_score",
    "evaluate_lockdown_ml",
    "generate_recommendations",
    "build_scenario",
]


def _is_loaded(predictor) -> bool:
    return bool(predictor and getattr(predictor, "_is_loaded", False))


def predict_beds(state: str | None, target_year: int, cap: dict, bed_predictor) -> tuple[int, int, int]:
    if not (_is_loaded(bed_predictor) and state):
        return cap["total"], cap["icu"], cap["available"]
    ml_total = ml_icu = 0
    for ward in ["General", "ICU", "Emergency", "Maternity"]:
        try:
            result = bed_predictor.predict({
                "state": state,
                "ward_type": ward,
                "months_ahead": max(1, min(120, 6 + (target_year - 2026) * 12)),
            })
            forecasts = result.get("forecast", [])
            if forecasts:
                beds = forecasts[-1]["predicted_beds"] * max(1, cap["hospitals"])
                ml_total += beds
                if ward == "ICU":
                    ml_icu = beds
        except Exception as e:
            logger.warning(f"BedPredictor {ward}: {e}")
    return int(ml_total), int(ml_icu), max(0, int(ml_total * (1 - cap["occupancy"] / 100)))


def predict_mortality(
    state: str | None,
    disease: str,
    target_year: int,
    db: Session,
    mortality_predictor,
) -> float | None:
    cause = DISEASE_TO_CAUSE.get(disease, "Other")
    if not (_is_loaded(mortality_predictor) and state and cause != "Other"):
        return None
    districts = [d for d, s in getattr(mortality_predictor, "_district_to_state", {}).items() if s == state]
    if not districts:
        return None
    try:
        district_pop = fetch_district_population(districts[0], db)
        mr = mortality_predictor.predict({
            "district": districts[0],
            "age_group": "45-64",
            "cause": cause,
            "year": min(target_year, 2036),
            "month": 6,
            "population": district_pop,
        })
        return mr.get("predicted_death_rate", 0)
    except Exception as e:
        logger.warning(f"MortalityPredictor: {e}")
        return None


def predict_hospital_risk(
    disease: str,
    state: str | None,
    db: Session,
    hospital_predictor,
) -> list[dict]:
    mapped = DISEASE_MAP.get(disease)
    if _is_loaded(hospital_predictor) and mapped:
        try:
            rankings = hospital_predictor.predict({
                "disease": mapped, "state": state, "top_n": 20,
            }).get("rankings", [])
            hospitals = sorted(rankings, key=lambda x: x.get("hospital_score", 0))[:10]
            if hospitals:
                return [
                    {
                        "name": h.get("hospital_name"),
                        "district": h.get("district"),
                        "beds": h.get("total_beds", 0),
                        "type": h.get("hospital_type"),
                        "icu_beds": h.get("icu_beds", 0),
                        "specialists": h.get("specialist_count", 0),
                    }
                    for h in hospitals
                ]
        except Exception as e:
            logger.warning(f"HospitalPredictor: {e}")
    return fetch_fallback_at_risk_hospitals(state, db)


def _apply_scenario_scaling(
    projected: list[dict],
    target_year: int,
    disease: str,
    state: str,
    scenario_predictor,
) -> None:
    if not _is_loaded(scenario_predictor):
        return
    try:
        scenario = scenario_predictor.predict({
            "disease": disease,
            "state": state,
            "target_year": target_year,
            "yearly_r0": None,
        })
        if not scenario.get("is_ml"):
            return
        target_annual = scenario["total_cases"]
        forecast_months = [m for m in projected if m["year"] == target_year and m.get("projected")]
        forecast_total = sum(m["confirmed_cases"] for m in forecast_months)
        if forecast_total <= 0 or target_annual <= 0:
            return
        scale = target_annual / forecast_total
        for m in projected:
            if m.get("projected"):
                m["confirmed_cases"] = int(m["confirmed_cases"] * scale)
                m["deaths"] = int(m["deaths"] * scale)
                m["recovered"] = m["confirmed_cases"] - m["deaths"]
        logger.info(f"Scenario scale={scale:.2f} (target={target_annual}, forecast_total={forecast_total})")
    except Exception as e2:
        logger.warning(f"Scenario scaling failed: {e2}")


def compute_projections(
    monthly: list[dict],
    target_year: int,
    max_data_year: int,
    disease: str,
    state: str | None,
    totals: dict,
    ml_total: int,
    cur_total: int,
    ml_icu: int,
    cur_occupancy: float,
    avg_cfr: float,
    forecast_predictor,
    scenario_predictor=None,
) -> list[dict]:
    projected = list(monthly)
    if target_year <= max_data_year or not monthly or totals.get("total_confirmed", 0) <= 0:
        return [m for m in projected if m["year"] == target_year] if target_year <= max_data_year else projected

    if _is_loaded(forecast_predictor) and state:
        try:
            sorted_m = sorted(monthly, key=lambda x: (x["year"], x["month_num"]))
            months_needed = max(24, (target_year - max_data_year) * 12 + 12)
            ml_forecast = forecast_predictor.predict({
                "disease": disease,
                "state": state,
                "history": [(m["confirmed_cases"], m["deaths"]) for m in sorted_m[-3:]],
                "months_ahead": months_needed,
                "start_year_month": [sorted_m[-1]["year"], sorted_m[-1]["month_num"]],
            })
            for m in ml_forecast.get("forecast", []):
                if "month_num" not in m and "month" in m:
                    m["month_num"] = m["month"]
            projected.extend(ml_forecast.get("forecast", []))
            projected.sort(key=lambda x: (x["year"], x["month_num"]))
            _apply_scenario_scaling(projected, target_year, disease, state, scenario_predictor)
            return projected
        except Exception as e:
            logger.warning(f"ML forecast failed: {e}")

    logger.warning("ML forecast unavailable, returning historical data only")
    return projected


def _resolve_target_r0(
    disease: str,
    state: str | None,
    target_year: int,
    totals: dict,
    yearly_r0_data: list[dict],
    r0_predictor,
) -> float:
    for entry in yearly_r0_data:
        if entry["year"] == target_year:
            return entry["avg_r0"]
    if yearly_r0_data:
        last_entry = yearly_r0_data[-1]
        if target_year > last_entry["year"] and _is_loaded(r0_predictor) and state:
            try:
                result = r0_predictor.predict({"disease": disease, "state": state, "target_year": target_year})
                return result.get("predicted_r0", last_entry["avg_r0"])
            except Exception as e:
                logger.warning(f"R0Predictor failed: {e}")
        return last_entry["avg_r0"]
    return totals.get("avg_r0", 0)


def _aggregate_year_totals(year_entries: list[dict], target_r0: float) -> dict:
    confirmed = sum(m["confirmed_cases"] for m in year_entries)
    deaths = sum(m["deaths"] for m in year_entries)
    recovered = sum(m["recovered"] for m in year_entries)
    bed_demand = sum(m["bed_demand"] for m in year_entries)
    return {
        "total_confirmed": confirmed,
        "total_deaths": deaths,
        "total_recovered": recovered,
        "total_active": confirmed - deaths - recovered,
        "total_bed_demand": bed_demand,
        "total_icu_demand": sum(m["icu_demand"] for m in year_entries),
        "total_vent_demand": int(bed_demand * 0.3),  # heuristic: ~30% of bed cases need ventilation
        "avg_r0": target_r0,
        "avg_cfr": round(deaths / max(confirmed, 1) * 100, 2),
    }


def _build_ml_scenario(
    disease: str,
    state: str | None,
    target_year: int,
    totals: dict,
    monthly: list[dict],
    cap: dict,
    yearly_r0_data: list[dict],
    max_data_year: int,
    predictors: dict,
    db: Session,
) -> dict:
    bed_predictor = predictors.get("bed")
    mortality_predictor = predictors.get("mortality")
    hospital_predictor = predictors.get("hospital")
    forecast_predictor = predictors.get("forecast")
    scenario_predictor = predictors.get("scenario")
    risk_predictor = predictors.get("risk")

    ml_total, ml_icu, ml_avail = predict_beds(state, target_year, cap, bed_predictor)
    ml_death_rate = predict_mortality(state, disease, target_year, db, mortality_predictor)
    hospitals_at_risk = predict_hospital_risk(disease, state, db, hospital_predictor)
    projected_monthly = compute_projections(
        monthly, target_year, max_data_year, disease, state,
        totals, ml_total, cap["total"], ml_icu, cap["occupancy"],
        totals.get("avg_cfr", 0), forecast_predictor, scenario_predictor,
    )

    year_entries = [m for m in projected_monthly if m["year"] == target_year]
    if year_entries:
        totals = _aggregate_year_totals(year_entries, totals["avg_r0"])

    peak_entry = max(year_entries, key=lambda x: x["confirmed_cases"]) if year_entries else None
    peak_bed_demand = peak_entry["bed_demand"] if peak_entry else 0
    peak_icu_demand = peak_entry["icu_demand"] if peak_entry else 0
    total_year_deaths = sum(m["deaths"] for m in year_entries) if year_entries else 0
    projected_occupancy = min(
        99.9,
        round(((cap["occupancy"] / 100 * cap["total"]) + peak_bed_demand) / max(cap["total"] + peak_bed_demand, 1) * 100, 1),
    )
    bed_shortage = max(0, int(peak_bed_demand - ml_avail))
    icu_shortage = max(0, int(peak_icu_demand - ml_icu))

    risk_score, risk_level, _ml_risk = compute_risk_score(
        totals, target_year, totals.get("avg_cfr", 0), peak_bed_demand, ml_avail,
        ml_total, cap["total"], cap["occupancy"], cap["hospitals"], disease, state, risk_predictor,
    )
    verdict = risk_level_to_verdict(risk_level, risk_score)
    lockdown_info = evaluate_lockdown_ml(totals, disease, state, predictors=predictors)
    recommendations = generate_recommendations(
        projected_occupancy, bed_shortage, icu_shortage,
        totals.get("avg_cfr", 0), totals.get("avg_r0", 0),
        hospitals_at_risk, risk_level, state, target_year, lockdown_info,
    )

    return {
        "disease": disease,
        "disease_info": DISEASE_INFO.get(disease, {}),
        "state": state or "All India",
        "projection_year": target_year,
        "scenario": {
            "predicted_peak_demand": peak_bed_demand,
            "predicted_cfr": totals.get("avg_cfr", 0),
            "forecast_months": len(projected_monthly),
            "data_source": "real_data" if disease == "COVID-19" else "who_parameterized",
            "ml_models_used": {
                "bed_predictor": _is_loaded(bed_predictor),
                "mortality_predictor": _is_loaded(mortality_predictor),
                "hospital_predictor": _is_loaded(hospital_predictor),
                "forecast_predictor": _is_loaded(forecast_predictor),
                "risk_predictor": _is_loaded(risk_predictor),
                "scenario_predictor": _is_loaded(scenario_predictor),
                "r0_predictor": _is_loaded(predictors.get("r0")),
                "lockdown_predictor": _is_loaded(predictors.get("lockdown")),
            },
        },
        "outbreak_summary": {
            "total_confirmed_cases": totals.get("total_confirmed", 0),
            "total_deaths": totals.get("total_deaths", 0),
            "total_recovered": totals.get("total_recovered", 0),
            "total_active_cases": totals.get("total_active", 0),
            "total_bed_demand": totals.get("total_bed_demand", 0),
            "total_icu_demand": totals.get("total_icu_demand", 0),
            "total_ventilator_demand": totals.get("total_vent_demand", 0),
            "avg_reproduction_rate": totals.get("avg_r0", 0),
            "avg_case_fatality_rate": totals.get("avg_cfr", 0),
        },
        "current_capacity": {
            "bed_occupancy": round(cap["occupancy"], 1),
            "available_beds": cap["available"],
            "total_beds": cap["total"],
            "icu_capacity": cap["icu"],
            "hospitals": cap["hospitals"],
        },
        "ml_predicted_capacity": {
            "predicted_total_beds": ml_total,
            "predicted_icu_beds": ml_icu,
            "predicted_available_beds": ml_avail,
            "model": "GradientBoostingRegressor" if _is_loaded(bed_predictor) else "DB fallback",
            "ml_death_rate_per_100k": ml_death_rate,
            "ml_model": "GradientBoostingRegressor" if ml_death_rate else "DB fallback",
        },
        "projected_impact": {
            "bed_occupancy": projected_occupancy,
            "available_beds": max(0, ml_avail - peak_bed_demand),
            "bed_shortage": bed_shortage,
            "icu_shortage": icu_shortage,
            "projected_deaths": total_year_deaths,
            "projected_cfr": totals.get("avg_cfr", 0),
            "projected_bed_demand": peak_bed_demand,
            "projected_icu_demand": peak_icu_demand,
        },
        "tolerability": {
            "risk_score": risk_score,
            "risk_level": risk_level,
            "verdict": verdict,
            "bed_occupancy_risk": int(projected_occupancy),
            "fatality_risk": min(20, int(totals.get("avg_cfr", 0) / 2.5)),
            "icu_capacity_risk": min(10, int(max(0, peak_icu_demand - ml_icu) / max(peak_icu_demand, 1) * 10)),
            "bed_demand_risk": min(85, int((total_year_deaths ** 0.5) * 0.5)),
        },
        "monthly_breakdown": projected_monthly,
        "hospitals_at_risk": hospitals_at_risk,
        "recommendations": recommendations,
        "recommendations_detailed": format_detailed_recommendations(recommendations),
        "lockdown_recommended": lockdown_info.get("lockdown_recommended", False),
        "yearly_r0_trend": yearly_r0_data,
    }


def build_scenario(
    disease: str,
    state: str | None,
    target_year: int | None,
    db: Session,
    manual_r0: float | None = None,
    predictors: dict | None = None,
) -> dict:
    if state:
        state = normalize_state(state)

    totals = fetch_outbreak_totals(disease, state, db)
    monthly = fetch_monthly_series(disease, state, db)
    cap = fetch_capacity(state, db)
    yearly_r0_data = fetch_yearly_r0(disease, state, db)

    if not monthly:
        raise HTTPException(status_code=404, detail=f"No monthly outbreak data for {disease}/{state}")

    min_year = min(m["year"] for m in monthly)
    max_data_year = max(m["year"] for m in monthly)
    clamped_year = min(max(target_year if target_year else max_data_year, min_year), 2040)

    if manual_r0 is not None:
        return build_manual_r0_scenario(disease, state, clamped_year, manual_r0, totals, cap)

    registry = predictors if predictors is not None else loaded_predictors
    totals["avg_r0"] = _resolve_target_r0(disease, state, clamped_year, totals, yearly_r0_data, registry.get("r0"))
    return _build_ml_scenario(disease, state, clamped_year, totals, monthly, cap, yearly_r0_data, max_data_year, registry, db)

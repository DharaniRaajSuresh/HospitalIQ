"""Pure domain policy logic for pandemic risk scoring, lockdown advice, and manual R0 scenarios."""
import logging

from backend.app_state import loaded_predictors

logger = logging.getLogger(__name__)

DISEASE_INFO = {
    "COVID-19": {"type": "Coronavirus", "cfr": "1-5%", "r0": "2.5-4.0"},
    "Ebola": {"type": "Viral Hemorrhagic Fever", "cfr": "50-90%", "r0": "1.5-2.0"},
    "H1N1": {"type": "Pandemic Influenza", "cfr": "0.1-2%", "r0": "1.4-1.8"},
    "SARS": {"type": "Coronavirus", "cfr": "10-15%", "r0": "2.0-3.5"},
    "Nipah": {"type": "Henipavirus", "cfr": "40-75%", "r0": "1.2-1.7"},
    "Marburg": {"type": "Viral Hemorrhagic Fever", "cfr": "24-88%", "r0": "1.5-2.0"},
}
DISEASE_DEFAULT_R0 = {
    "COVID-19": 3.25, "Ebola": 1.75, "H1N1": 1.6, "SARS": 2.75, "Nipah": 1.45, "Marburg": 1.75,
}
DISEASE_TO_CAUSE = {
    "COVID-19": "Respiratory", "Ebola": "Infectious", "H1N1": "Respiratory",
    "SARS": "Respiratory", "Nipah": "Infectious", "Marburg": "Infectious",
}
DISEASE_MAP = {"COVID-19": "Pneumonia", "H1N1": "Pneumonia", "SARS": "Pneumonia"}
RISK_VERDICTS = {
    "low": "Tolerable",
    "moderate": "Concerning",
    "high": "Critical",
    "critical": "Overwhelming",
}


def score_to_risk_level(score: float) -> str:
    if score < 30:
        return "low"
    if score < 55:
        return "moderate"
    if score < 80:
        return "high"
    return "critical"


def risk_level_to_verdict(risk_level: str, score: float) -> str:
    return RISK_VERDICTS.get(risk_level) or RISK_VERDICTS[score_to_risk_level(score)]


def _recommendation_category(rec: str) -> str:
    lower = rec.lower()
    if "lockdown" in lower:
        return "lockdown"
    if "bed" in lower or "icu" in lower:
        return "capacity"
    if "containment" in lower:
        return "containment"
    return "alert"


def format_detailed_recommendations(recommendations: list[str]) -> list[dict]:
    return [
        {"priority": i + 1, "message": rec, "category": _recommendation_category(rec)}
        for i, rec in enumerate(recommendations)
    ]


def compute_risk_score(
    totals: dict,
    target_year: int,
    projected_cfr: float,
    peak_bed_demand: int,
    ml_avail: int,
    ml_total: int,
    cur_total: int,
    cur_occupancy: float,
    hospital_count: int,
    disease: str,
    state: str | None,
    risk_predictor,
) -> tuple[float, str, bool]:
    risk_input = {
        "disease": disease,
        "state": state or "",
        "total_confirmed": totals.get("total_confirmed", 0),
        "total_deaths": totals.get("total_deaths", 0),
        "avg_cfr": projected_cfr,
        "avg_r0": totals.get("avg_r0", 0),
        "total_bed_demand": totals.get("total_bed_demand", 0),
        "total_icu_demand": totals.get("total_icu_demand", 0),
        "peak_monthly_cases": totals.get("total_confirmed", 0),
        "total_beds": ml_total if state else cur_total,
        "bed_occupancy": cur_occupancy,
        "hospital_count": hospital_count,
    }
    if risk_predictor and getattr(risk_predictor, "_is_loaded", False) and state:
        try:
            pred = risk_predictor.predict(risk_input)
            return (pred.get("risk_score") or 0, pred.get("risk_level") or "moderate", True)
        except Exception as e:
            logger.warning("Risk prediction in pandemic service failed: %s", e)

    deaths = totals.get("total_deaths", 0)
    score = (
        min(100, int((deaths ** 0.5) * 0.5))
        + min(20, int(projected_cfr / 2.5))
        + min(10, int(max(0, peak_bed_demand - ml_avail) / max(peak_bed_demand, 1) * 10))
    )
    return (score, score_to_risk_level(score), False)


def evaluate_lockdown_ml(
    totals: dict,
    disease: str,
    state: str | None,
    predictors: dict | None = None,
) -> dict:
    registry = predictors if predictors is not None else loaded_predictors
    lockdown_predictor = registry.get("lockdown")
    if lockdown_predictor and getattr(lockdown_predictor, "_is_loaded", False) and state:
        try:
            return lockdown_predictor.predict({
                "avg_r0": totals.get("avg_r0", 0),
                "avg_cfr": totals.get("avg_cfr", 0),
                "total_cases": totals.get("total_confirmed", 0),
                "total_deaths": totals.get("total_deaths", 0),
                "total_bed_demand": totals.get("total_bed_demand", 0),
                "total_icu_demand": totals.get("total_icu_demand", 0),
            })
        except Exception as e:
            logger.warning(f"Lockdown ML failed: {e}")
    r0 = totals.get("avg_r0", 0)
    return {
        "lockdown_probability": round(min(1.0, r0 / 5.0), 3),
        "lockdown_recommended": r0 > 3.5,
        "model": "deterministic",
        "is_ml": False,
    }


def generate_recommendations(
    projected_occupancy: float,
    bed_shortage: int,
    icu_shortage: int,
    projected_cfr: float,
    avg_r0: float,
    hospitals_at_risk: list,
    risk_level: str,
    state: str | None,
    target_year: int,
    lockdown_info: dict | None = None,
) -> list[str]:
    recs = []
    if projected_occupancy > 85:
        recs.append(f"Bed occupancy may hit {projected_occupancy}% in {target_year} — activate surge capacity protocols")
    if bed_shortage > 0:
        recs.append(f"Estimated bed shortage of {bed_shortage} in peak month — consider temporary facilities")
    if icu_shortage > 0:
        recs.append(f"ICU shortage of {icu_shortage} beds — ICU demand exceeds capacity")
    if projected_cfr > 10:
        recs.append(f"Projected fatality rate {projected_cfr}% — escalate ICU capacity")
    if avg_r0 > 2:
        recs.append(f"High transmissibility (R0={avg_r0}) — strict containment measures recommended")
    if len(hospitals_at_risk) > 3:
        recs.append(f"{len(hospitals_at_risk)} ML-identified hospitals at risk — prioritize resource allocation")
    if lockdown_info and lockdown_info.get("lockdown_recommended"):
        prob = lockdown_info.get("lockdown_probability", 0) * 100
        recs.append(f"MANDATORY: Lockdown recommended ({prob:.0f}% confidence) — initiate immediately")
    elif lockdown_info and lockdown_info.get("lockdown_probability", 0) > 0.5:
        prob = lockdown_info.get("lockdown_probability", 0) * 100
        recs.append(f"ADVISORY: Prepare for potential lockdown ({prob:.0f}% probability)")

    if risk_level in ("high", "critical"):
        msg = (
            "CRITICAL: Emergency protocols must be activated before outbreak peak"
            if risk_level == "high"
            else "OVERWHELMING: Mass casualty triage, patient evacuation, and field hospitals required"
        )
        recs.append(msg)
    elif risk_level == "moderate":
        recs.append("Partial capacity strain expected — pre-position medical supplies")
    else:
        recs.append(f"Scenario is tolerable for {state or 'India'} in {target_year} — continue monitoring")
    return recs


def build_manual_r0_scenario(
    disease: str,
    state: str | None,
    target_year: int,
    manual_r0: float,
    totals: dict,
    cap: dict,
) -> dict:
    clamped_r0 = max(0.1, min(10.0, round(float(manual_r0), 2)))
    default_r0 = DISEASE_DEFAULT_R0.get(disease, 2.0)
    scale = clamped_r0 / default_r0

    def scaled(val: int | float | None) -> int:
        return int((val or 0) * scale)

    sc = scaled(totals.get("total_confirmed") or 0)
    sd = scaled(totals.get("total_deaths") or 0)
    cfr = round(sd / max(sc, 1) * 100, 2) if sc else 0
    risk_score = min(100, int(clamped_r0 / default_r0 * 50))
    risk_level = score_to_risk_level(risk_score)
    verdict = risk_level_to_verdict(risk_level, risk_score)
    lockdown = risk_score > 75

    recs = []
    if clamped_r0 > 2:
        recs.append(f"High transmissibility (R0={clamped_r0}) — strict containment measures recommended")
    if lockdown:
        recs.append("MANDATORY: Lockdown recommended — initiate immediately")
    if risk_level in ("high", "critical"):
        recs.append("CRITICAL: Emergency protocols must be activated")
    elif risk_level == "moderate":
        recs.append("Partial capacity strain expected — pre-position medical supplies")
    else:
        recs.append(f"Scenario is tolerable for {state or 'India'} — continue monitoring")

    ml_keys = [
        "bed_predictor", "mortality_predictor", "hospital_predictor",
        "forecast_predictor", "risk_predictor", "scenario_predictor", "r0_predictor",
    ]
    return {
        "disease": disease,
        "disease_info": DISEASE_INFO.get(disease, {}),
        "state": state or "All India",
        "projection_year": target_year,
        "scenario": {
            "predicted_peak_demand": 0,
            "predicted_cfr": cfr,
            "forecast_months": 0,
            "data_source": "manual_r0",
            "ml_models_used": dict.fromkeys(ml_keys, False),
        },
        "outbreak_summary": {
            "total_confirmed_cases": sc,
            "total_deaths": sd,
            "total_recovered": scaled(totals.get("total_recovered") or 0),
            "total_active_cases": scaled(totals.get("total_active") or 0),
            "total_bed_demand": scaled(totals.get("total_bed_demand") or 0),
            "total_icu_demand": scaled(totals.get("total_icu_demand") or 0),
            "total_ventilator_demand": scaled(totals.get("total_vent_demand") or 0),
            "avg_reproduction_rate": clamped_r0,
            "avg_case_fatality_rate": cfr,
        },
        "current_capacity": {
            "bed_occupancy": round(cap["occupancy"], 1),
            "available_beds": cap["available"],
            "total_beds": cap["total"],
            "icu_capacity": cap["icu"],
            "hospitals": cap["hospitals"],
        },
        "ml_predicted_capacity": {
            "predicted_total_beds": 0,
            "predicted_icu_beds": 0,
            "predicted_available_beds": 0,
            "model": "manual_r0",
            "ml_death_rate_per_100k": None,
            "ml_model": "manual_r0",
        },
        "projected_impact": {
            "bed_occupancy": round(cap["occupancy"], 1),
            "available_beds": cap["available"],
            "bed_shortage": 0,
            "icu_shortage": 0,
            "projected_deaths": sd,
            "projected_cfr": cfr,
            "projected_bed_demand": scaled(totals.get("total_bed_demand") or 0),
            "projected_icu_demand": scaled(totals.get("total_icu_demand") or 0),
        },
        "tolerability": {
            "risk_score": risk_score,
            "risk_level": risk_level,
            "verdict": verdict,
            "bed_occupancy_risk": 0,
            "fatality_risk": 0,
            "icu_capacity_risk": 0,
            "bed_demand_risk": 0,
        },
        "monthly_breakdown": [],
        "hospitals_at_risk": [],
        "recommendations": recs,
        "recommendations_detailed": [
            {
                "priority": i + 1,
                "message": r,
                "category": "containment" if "containment" in r.lower() else "lockdown" if "lockdown" in r.lower() else "alert",
            }
            for i, r in enumerate(recs)
        ],
        "lockdown_recommended": lockdown,
        "yearly_r0_trend": [],
        "r0_source": "manual",
    }

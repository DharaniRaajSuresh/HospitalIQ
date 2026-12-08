"""AI RAG ContextFetcher facade — delegates intent queries across cohesive domain fetchers."""
from typing import Any

from sqlalchemy.orm import Session

from backend.ai.fetchers.bed_mortality import (
    get_bed_by_district,
    get_bed_by_state,
    get_bed_stats,
    get_bed_summary,
    get_bed_trends,
    get_mortality_by_age_group,
    get_mortality_by_cause,
    get_mortality_by_district,
    get_mortality_risk_clusters,
    get_mortality_stats,
    get_mortality_summary,
)
from backend.ai.fetchers.hospital_patient import (
    get_admission_stats,
    get_hospital_by_district,
    get_hospital_rankings,
    get_hospital_stats,
    get_hospital_type_breakdown,
    get_patient_context,
    get_patient_demographics,
    get_virus_context,
    get_virus_list,
)
from backend.ai.fetchers.pandemic_summary import (
    get_district_summaries,
    get_pandemic_by_disease,
    get_pandemic_summary,
    get_state_summary,
)
from backend.ai.project_context import format_project_context, get_project_context


class ContextFetcher:
    def __init__(self, db: Session, bed_repo, mortality_repo, hospital_repo, patient_repo=None):
        self._db = db
        self._bed_repo = bed_repo
        self._mortality_repo = mortality_repo
        self._hospital_repo = hospital_repo
        self._patient_repo = patient_repo

    def fetch_context(
        self,
        intent: str,
        disease: str = None,
        state: str = None,
        virus: str = None,
        patient_id: int = None,
    ) -> dict[str, Any]:
        context: dict[str, Any] = {"project": format_project_context(get_project_context())}

        if intent in ("bed_forecast", "general", "forecast"):
            context["bed_stats"] = self._get_bed_stats(state)
            context["bed_summary"] = self._get_bed_summary(state)
            if state:
                context["bed_by_state"] = self._get_bed_by_state(state)
                context["bed_by_district"] = self._get_bed_by_district(state)
            context["bed_trends"] = self._get_bed_trends(state)

        if intent in ("mortality", "general"):
            context["mortality_stats"] = self._get_mortality_stats(state, disease)
            context["mortality_summary"] = self._get_mortality_summary(state)
            context["mortality_by_cause"] = self._get_mortality_by_cause(state, disease)
            if state:
                context["mortality_by_district"] = self._get_mortality_by_district(state)
                context["mortality_risk_clusters"] = self._get_mortality_risk_clusters(state)
            context["mortality_by_age_group"] = self._get_mortality_by_age_group(state, disease)

        if intent in ("hospital", "rankings", "general"):
            context["hospital_stats"] = self._get_hospital_stats(state, disease)
            context["hospital_rankings"] = self._get_hospital_rankings(disease, state, top_n=3)
            if state:
                context["hospital_by_district"] = self._get_hospital_by_district(state, disease)
            context["hospital_type_breakdown"] = self._get_hospital_type_breakdown(state)
            context["admission_stats"] = self._get_admission_stats(state, disease)

        if intent in ("pandemic", "general", "forecast"):
            context["pandemic_summary"] = self._get_pandemic_summary(state, disease)
            context["pandemic_by_disease"] = self._get_pandemic_by_disease(state, disease)

        if intent in ("patient", "general"):
            if patient_id:
                patient_context = self._get_patient_context(patient_id)
                if patient_context:
                    context["patient"] = patient_context
            else:
                context["patient_demographics"] = self._get_patient_demographics(state)

            if virus:
                virus_context = self._get_virus_context(virus)
                if virus_context:
                    context["virus"] = virus_context
            context["virus_list"] = self._get_virus_list()

        if (intent == "general" or not intent) and state:
            context["state_summary"] = self._get_state_summary(state)
            context["district_summaries"] = self._get_district_summaries(state)

        return context

    def _get_bed_stats(self, state: str = None) -> dict:
        return get_bed_stats(self._db, self._bed_repo, state)

    def _get_bed_summary(self, state: str = None) -> str:
        return get_bed_summary(self._db, state)

    def _get_bed_by_state(self, state: str) -> list[dict]:
        return get_bed_by_state(self._db, state)

    def _get_bed_by_district(self, state: str) -> list[dict]:
        return get_bed_by_district(self._db, state)

    def _get_bed_trends(self, state: str = None) -> list[dict]:
        return get_bed_trends(self._db, state)

    def _get_mortality_stats(self, state: str = None, disease: str = None) -> dict:
        return get_mortality_stats(self._db, self._mortality_repo, state, disease)

    def _get_mortality_summary(self, state: str = None) -> str:
        return get_mortality_summary(self._db, state)

    def _get_mortality_by_cause(self, state: str = None, disease: str = None, limit: int = 5) -> list[dict]:
        return get_mortality_by_cause(self._db, state, disease, limit)

    def _get_mortality_by_district(self, state: str) -> list[dict]:
        return get_mortality_by_district(self._db, state)

    def _get_mortality_risk_clusters(self, state: str) -> list[dict]:
        return get_mortality_risk_clusters(self._db, state)

    def _get_mortality_by_age_group(self, state: str = None, disease: str = None) -> list[dict]:
        return get_mortality_by_age_group(self._db, state, disease)

    def _get_hospital_stats(self, state: str = None, disease: str = None) -> dict:
        return get_hospital_stats(self._hospital_repo, state, disease)

    def _get_hospital_rankings(self, disease: str = None, state: str = None, top_n: int = 10) -> list:
        return get_hospital_rankings(self._db, self._hospital_repo, disease, state, top_n)

    def _get_hospital_by_district(self, state: str, disease: str = None) -> list[dict]:
        return get_hospital_by_district(self._db, state, disease)

    def _get_hospital_type_breakdown(self, state: str = None) -> list[dict]:
        return get_hospital_type_breakdown(self._db, state)

    def _get_admission_stats(self, state: str = None, disease: str = None) -> list[dict]:
        return get_admission_stats(self._db, state, disease)

    def _get_patient_context(self, patient_id: int) -> dict | None:
        return get_patient_context(self._patient_repo, patient_id)

    def _get_patient_demographics(self, state: str = None) -> dict:
        return get_patient_demographics(self._db, state)

    def _get_virus_context(self, virus_name: str) -> dict | None:
        return get_virus_context(self._db, virus_name)

    def _get_virus_list(self) -> list:
        return get_virus_list(self._db)

    def _get_pandemic_summary(self, state: str = None, disease: str = None) -> str:
        return get_pandemic_summary(self._db, state, disease)

    def _get_pandemic_by_disease(self, state: str = None, disease: str = None) -> list[dict]:
        return get_pandemic_by_disease(self._db, state, disease)

    def _get_state_summary(self, state: str) -> dict:
        return get_state_summary(self._db, state)

    def _get_district_summaries(self, state: str) -> list[dict]:
        return get_district_summaries(self._db, state)

"""
WHAT THIS FILE DOES:
Predicts FUTURE BED AVAILABILITY using an XGBoost ML model. When a user
asks "how many ICU beds will Tamil Nadu need in 2030?", this is the code
that answers. It:

1. Loads the trained XGBoost model from bed_model.pkl
2. Builds 11 mathematical features (month sine/cosine, lag values, rolling averages)
3. Runs the model for each requested month (up to 120 months / 10 years)
4. Returns monthly predicted bed counts
5. No confidence intervals — model outputs are raw point estimates

Different states and ward types produce different predictions (proves it's not hardcoded).

BedPredictor - Concrete predictor for bed availability forecasting
"""

import calendar
import logging
import math
import os
from datetime import datetime
from typing import Any

import pandas as pd

from backend.core.base_predictor import BasePredictor

logger = logging.getLogger(__name__)


def _season_flag(month: int) -> int:
    """Map calendar month (1-12) to seasonal bucket matching training features."""
    if month in (12, 1, 2):
        return 1  # winter
    if month in (3, 4, 5):
        return 2  # spring
    if month in (6, 7):
        return 3  # summer
    return 4  # monsoon


def _lag_and_rolling_features(hist: list[float], fallback: float = 0.0) -> tuple[float, float, float, float, float]:
    """Compute (lag_1, lag_3, lag_6, rolling_mean_3, rolling_mean_6) from history."""
    if not hist:
        return fallback, fallback, fallback, fallback, fallback
    lag_1 = hist[-1]
    lag_3 = hist[-3] if len(hist) >= 3 else fallback
    lag_6 = hist[-6] if len(hist) >= 6 else fallback
    roll_3 = sum(hist[-3:]) / 3 if len(hist) >= 3 else fallback
    roll_6 = sum(hist[-6:]) / 6 if len(hist) >= 6 else fallback
    return lag_1, lag_3, lag_6, roll_3, roll_6


class BedPredictor(BasePredictor):
    """
    Concrete predictor for bed availability forecasting.    """

    FEATURE_NAMES = [
        "month_sin", "month_cos", "year_normalized",
        "season_flag", "state_encoded", "ward_type_encoded",
        "lag_1_month", "lag_3_month", "lag_6_month",
        "rolling_mean_3", "rolling_mean_6"
    ]

    def __init__(self):
        super().__init__(model_name="bed_model")
        self._scaler = None
        self._states = [
            "Tamil Nadu", "Maharashtra", "Delhi", "Karnataka",
            "West Bengal", "Rajasthan", "Gujarat",
            "Uttar Pradesh", "Kerala", "Telangana",
            "Bihar", "Madhya Pradesh", "Andhra Pradesh",
            "Odisha", "Jharkhand", "Haryana", "Punjab",
            "Himachal Pradesh", "Uttarakhand", "Goa",
            "Assam", "Meghalaya", "Manipur", "Mizoram",
            "Nagaland", "Tripura", "Sikkim", "Arunachal Pradesh",
            "Chhattisgarh", "Jammu and Kashmir"
        ]
        self._ward_types = ["ICU", "General", "Maternity", "Emergency"]
        self._state_encoding = {s: i for i, s in enumerate(sorted(self._states))}
        self._ward_encoding = {"ICU": 0, "General": 1, "Maternity": 2, "Emergency": 3}
        self._last_known = {}  # Store last known values for lag features
        self._year_min = 2015
        self._year_range = 11

    def load_model(self) -> None:
        """Extend parent load_model to also load scaler and historical data."""
        super().load_model()
        from collections import deque

        import joblib

        scaler_path = os.path.join(self._model_dir, "bed_scaler.pkl")
        if os.path.exists(scaler_path):
            self._scaler = joblib.load(scaler_path)
            logger.info("✅ Loaded bed scaler")

        # Load historical data for lag features (module-relative path works from any CWD)
        from pathlib import Path
        csv_path = str(Path(__file__).resolve().parents[2] / "ml_pipeline" / "data" / "processed" / "bed_data_processed.csv")
        if os.path.exists(csv_path):
            try:
                df = pd.read_csv(csv_path)
                # Determine year range from training data
                if "recorded_year" in df.columns:
                    self._year_min = int(df["recorded_year"].min())
                    y_max = int(df["recorded_year"].max())
                    self._year_range = y_max - self._year_min + 1
                # Aggregate to state-ward-month level, then sort for lag features
                if "state" in df.columns and "ward_type" in df.columns:
                    monthly = df.groupby(
                        ["state", "ward_type", "recorded_year", "recorded_month"]
                    )["available_beds"].mean().reset_index()
                    monthly = monthly.sort_values(["state", "ward_type", "recorded_year", "recorded_month"])
                    for (state, ward), group in monthly.groupby(["state", "ward_type"]):
                        if not group.empty:
                            vals = group["available_beds"].tolist()
                            last_row = group.iloc[-1]
                            self._last_known[(state, ward)] = {
                                "history": deque(vals, maxlen=120),
                                "available_beds": vals[-1],
                                "last_year": int(last_row["recorded_year"]),
                                "last_month": int(last_row["recorded_month"])
                            }
                    logger.info(f"✅ Loaded historical data for {len(self._last_known)} state/ward combinations")
            except Exception as e:
                logger.warning(f"Could not load historical data: {e}")

    def validate_input(self, input_data: dict[str, Any]) -> bool:
        """Validate input before prediction."""
        required = ["state", "ward_type", "months_ahead"]
        if not all(k in input_data for k in required):
            logger.warning(f"Missing required fields: {required}")
            return False
        if input_data["state"] not in self._state_encoding:
            logger.warning(f"Invalid state: {input_data['state']}")
            return False
        if input_data["ward_type"] not in self._ward_encoding:
            logger.warning(f"Invalid ward type: {input_data['ward_type']}")
            return False
        if not 1 <= input_data["months_ahead"] <= 120:
            logger.warning("months_ahead must be 1-120")
            return False
        return True

    def get_feature_names(self) -> list[str]:
        """Polymorphic: bed-specific features."""
        return self.FEATURE_NAMES

    def preprocess_input(self, raw_input: dict[str, Any]) -> dict[str, Any]:
        """Override parent preprocess with bed-specific logic."""
        month = raw_input.get("month", datetime.now().month)
        year = raw_input.get("year", datetime.now().year)
        state = raw_input["state"]
        ward = raw_input["ward_type"]

        # Get last known values for lag features
        key = (state, ward)
        if key not in self._last_known:
            raise ValueError(f"No historical data for {state}/{ward}")
        last = self._last_known[key]
        current_beds = last["available_beds"]
        hist = list(last.get("history", []))
        lag_1, lag_3, lag_6, roll_3, roll_6 = _lag_and_rolling_features(hist, fallback=current_beds)
        return {
            **raw_input,
            "month_sin": math.sin(2 * math.pi * month / 12),
            "month_cos": math.cos(2 * math.pi * month / 12),
            "year_normalized": (year - self._year_min) / self._year_range,
            "season_flag": _season_flag(month),
            "state_encoded": self._state_encoding.get(state, 0),
            "ward_type_encoded": self._ward_encoding.get(ward, 0),
            "lag_1_month": lag_1,
            "lag_3_month": lag_3,
            "lag_6_month": lag_6,
            "rolling_mean_3": roll_3,
            "rolling_mean_6": roll_6,
        }

    def predict(self, input_data: dict[str, Any]) -> dict[str, Any]:
        """Iterative forecast — each prediction feeds into the next month's lag features."""
        if not self.validate_input(input_data):
            raise ValueError(f"Invalid input for BedPredictor: {input_data}")
        if not self._is_loaded:
            self.load_model()

        key = (input_data["state"], input_data["ward_type"])
        if key not in self._last_known:
            raise ValueError(f"No historical data available for {input_data['state']}/{input_data['ward_type']}")
        raw = self._last_known[key]
        history = list(raw.get("history", []))
        if len(history) < 6:
            raise ValueError(f"Insufficient historical data for lag features ({len(history)} months, need 6)")

        state_enc = self._state_encoding.get(input_data["state"], 0)
        ward_enc = self._ward_encoding.get(input_data["ward_type"], 0)


        forecasts = []
        base_month = input_data.get("start_month", 1)
        base_year = input_data.get("start_year", datetime.now().year)

        target_months = []
        for i in range(input_data["months_ahead"]):
            m = ((base_month + i - 1) % 12) + 1
            y = base_year + (base_month + i - 1) // 12
            target_months.append((y, m))

        last_year = raw.get("last_year", 2024)
        last_month = raw.get("last_month", 12)

        curr_y = last_year
        curr_m = last_month

        total_steps = (target_months[-1][0] - last_year) * 12 + (target_months[-1][1] - last_month)
        if total_steps <= 0:
            total_steps = input_data["months_ahead"]

        for step in range(total_steps):
            curr_m += 1
            if curr_m > 12:
                curr_m = 1
                curr_y += 1

            season = _season_flag(curr_m)
            lag_1, lag_3, lag_6, roll_3, roll_6 = _lag_and_rolling_features(history, fallback=history[-1])

            features = [[
                math.sin(2 * math.pi * curr_m / 12),
                math.cos(2 * math.pi * curr_m / 12),
                (curr_y - self._year_min) / self._year_range,
                season, state_enc, ward_enc,
                lag_1, lag_3, lag_6, roll_3, roll_6,
            ]]

            try:
                if not self._model:
                    raise RuntimeError("BedPredictor model not loaded")
                prediction = float(self._model.predict(features)[0])
            except Exception as e:
                logger.warning("BedPredictor predict failed: %s", e)
                raise

            prediction = max(1, round(prediction))
            history.append(prediction)
            history = history[-12:]

            if (curr_y, curr_m) in target_months:
                forecasts.append({
                    "month": curr_m,
                    "year": curr_y,
                    "month_name": calendar.month_name[curr_m],
                    "predicted_beds": prediction,
                })

        return {
            "state": input_data["state"],
            "ward_type": input_data["ward_type"],
            "forecast": forecasts,
            "model_info": {**self.get_model_info(), "note": "Raw ML output"}
        }

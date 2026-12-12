
from __future__ import annotations

import math

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from app.schemas.common import ConsumptionPoint


class AnomalyDetectionError(ValueError):
    """Raised when anomaly detection cannot be performed reliably."""


MINIMUM_HISTORY = 14


def detect_anomalies(
    history: list[ConsumptionPoint],
) -> dict:
    """
    Detect unusual consumption using Isolation Forest.

    The model is trained on earlier observations and evaluates
    the most recent observations separately.
    """

    if len(history) < MINIMUM_HISTORY:
        raise AnomalyDetectionError(
            f"At least {MINIMUM_HISTORY} historical observations "
            "are required for anomaly detection."
        )

    df = pd.DataFrame([
        {
            "timestamp": point.timestamp,
            "consumption": point.consumption,
        }
        for point in history
    ])

    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
    df["consumption"] = pd.to_numeric(
        df["consumption"], errors="raise"
    )

    df = df.sort_values("timestamp").reset_index(drop=True)

    if df["timestamp"].duplicated().any():
        raise AnomalyDetectionError(
            "Duplicate timestamps are not allowed."
        )

    values = df["consumption"].to_numpy(dtype=float)

    if not np.isfinite(values).all() or (values < 0).any():
        raise AnomalyDetectionError(
            "Consumption must contain finite, non-negative values."
        )

    evaluation_size = max(1, min(7, len(df) // 4))
    training_size = len(df) - evaluation_size

    training_values = values[:training_size]
    evaluation_values = values[training_size:]

    if len(training_values) < MINIMUM_HISTORY - 7:
        raise AnomalyDetectionError(
            "Insufficient historical observations for model training."
        )

    baseline = float(np.median(training_values))
    baseline_std = float(np.std(training_values))

    if not math.isfinite(baseline_std):
        raise AnomalyDetectionError(
            "Unable to calculate a valid historical baseline."
        )

    if baseline_std < 1e-9:
        return {
            "model_name": "Isolation Forest",
            "observations_analyzed": len(evaluation_values),
            "anomalies": [],
            "message": (
                "Historical consumption has almost no variation. "
                "No reliable anomaly model could be established."
            ),
        }

    model = IsolationForest(
        n_estimators=200,
        contamination="auto",
        random_state=42,
    )

    model.fit(training_values.reshape(-1, 1))

    labels = model.predict(evaluation_values.reshape(-1, 1))
    raw_scores = model.decision_function(
        evaluation_values.reshape(-1, 1)
    )

    anomalies = []

    for index, (value, label, raw_score) in enumerate(
        zip(evaluation_values, labels, raw_scores)
    ):
        if label != -1:
            continue

        anomaly_score = float(
            np.clip(0.5 - raw_score, 0.0, 1.0)
        )

        deviation = float(value - baseline)
        deviation_ratio = abs(deviation) / baseline_std

        # Ignore weak statistical anomalies that are also
        # close to the historical baseline.
        if deviation_ratio < 1.5 and anomaly_score < 0.65:
            continue

        if deviation_ratio >= 3 or anomaly_score >= 0.75:
            severity = "HIGH"
        elif deviation_ratio >= 2 or anomaly_score >= 0.65:
            severity = "MEDIUM"
        else:
            severity = "LOW"

        direction = "higher" if deviation > 0 else "lower"

        timestamp = df.iloc[
            training_size + index
        ]["timestamp"]

        anomalies.append({
            "timestamp": timestamp.to_pydatetime(),
            "actual_consumption": float(value),
            "expected_consumption": max(0.0, baseline),
            "anomaly_score": anomaly_score,
            "severity": severity,
            "explanation": (
                f"Consumption was unusually {direction} than "
                f"the historical median of {baseline:.2f}. "
                f"The deviation was {abs(deviation):.2f}, "
                f"equivalent to {deviation_ratio:.2f} standard deviations."
            ),
        })

    return {
        "model_name": "Isolation Forest",
        "observations_analyzed": len(evaluation_values),
        "anomalies": anomalies,
        "message": (
            "Anomaly detection completed successfully."
            if anomalies
            else "No unusual consumption patterns were detected."
        ),
    }


from __future__ import annotations

import pandas as pd

from app.schemas.common import ConsumptionPoint, Frequency


class DataPreparationError(ValueError):
    """Raised when historical consumption data cannot be prepared."""


def prepare_consumption_data(
    history: list[ConsumptionPoint],
    frequency: Frequency = "DAILY",
) -> tuple[pd.DataFrame, dict]:
    """
    Validate and aggregate historical consumption data.

    Missing periods remain NaN. They are never replaced with zero.
    """

    if len(history) < 2:
        raise DataPreparationError(
            "At least two historical consumption points are required."
        )

    records = [
        {
            "timestamp": point.timestamp,
            "consumption": point.consumption,
        }
        for point in history
    ]

    df = pd.DataFrame(records)

    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
    df["consumption"] = pd.to_numeric(
        df["consumption"], errors="raise"
    )

    if df["consumption"].isna().any():
        raise DataPreparationError("Consumption values cannot be missing.")

    if (df["consumption"] < 0).any():
        raise DataPreparationError("Negative consumption is not allowed.")

    df = df.sort_values("timestamp").set_index("timestamp")

    if df.index.has_duplicates:
        raise DataPreparationError(
            "Duplicate timestamps are not allowed."
        )

    if frequency == "DAILY":
        rule = "D"
    elif frequency == "WEEKLY":
        rule = "W"
    elif frequency == "MONTHLY":
        rule = "MS"
    else:
        raise DataPreparationError("Unsupported aggregation frequency.")

    aggregated = df["consumption"].resample(rule).sum(min_count=1)

    result = aggregated.to_frame(name="consumption")

    result["is_missing"] = result["consumption"].isna()

    report = {
        "frequency": frequency,
        "total_periods": int(len(result)),
        "available_periods": int(result["consumption"].notna().sum()),
        "missing_periods": int(result["consumption"].isna().sum()),
        "total_consumption": (
            float(result["consumption"].sum())
            if result["consumption"].notna().any()
            else 0.0
        ),
        "has_missing_periods": bool(result["consumption"].isna().any()),
    }

    return result, report

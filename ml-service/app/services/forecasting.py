
from __future__ import annotations

import math

import numpy as np
import pandas as pd
from statsmodels.tsa.holtwinters import (
    ExponentialSmoothing,
    SimpleExpSmoothing,
)

from app.schemas.common import Frequency
from app.services.data_preparation import DataPreparationError


class ForecastingError(ValueError):
    """Raised when a reliable forecast cannot be generated."""


SEASONAL_PERIODS = {
    "DAILY": 7,
    "WEEKLY": 52,
    "MONTHLY": 12,
}

PANDAS_FREQUENCIES = {
    "DAILY": "D",
    "WEEKLY": "W-SUN",
    "MONTHLY": "MS",
}


def _validate_series(series: pd.Series, frequency: Frequency) -> pd.Series:
    if series.empty:
        raise ForecastingError("Historical consumption data is empty.")

    series = series.astype(float).sort_index()

    if series.isna().any():
        raise ForecastingError(
            "Historical data contains missing periods. "
            "Resolve missing periods before forecasting."
        )

    if not np.isfinite(series.to_numpy()).all():
        raise ForecastingError(
            "Historical data contains non-finite values."
        )

    if (series < 0).any():
        raise ForecastingError("Negative consumption is not allowed.")

    expected_index = pd.date_range(
        start=series.index.min(),
        end=series.index.max(),
        freq=PANDAS_FREQUENCIES[frequency],
    )

    if not series.index.equals(expected_index):
        raise ForecastingError(
            "Historical data does not have a continuous frequency."
        )

    return series


def _fit_model(
    series: pd.Series,
    frequency: Frequency,
):
    seasonal_period = SEASONAL_PERIODS[frequency]

    # Use seasonal Holt-Winters only when at least two
    # complete seasonal cycles are available.
    if len(series) >= seasonal_period * 2:
        try:
            model = ExponentialSmoothing(
                series,
                trend="add",
                seasonal="add",
                seasonal_periods=seasonal_period,
                initialization_method="estimated",
            )

            fitted = model.fit(optimized=True)

            if np.isfinite(fitted.fittedvalues).all():
                return fitted, f"Holt-Winters Additive Seasonal ({frequency})"

        except (ValueError, np.linalg.LinAlgError):
            pass

    # A non-seasonal trend model is used when seasonal
    # history is insufficient.
    if len(series) >= 3:
        try:
            model = ExponentialSmoothing(
                series,
                trend="add",
                initialization_method="estimated",
            )

            fitted = model.fit(optimized=True)

            if np.isfinite(fitted.fittedvalues).all():
                return fitted, "Holt Linear Trend"

        except (ValueError, np.linalg.LinAlgError):
            pass

    # For very short histories, use a simple exponential
    # smoothing model without a trend.
    model = SimpleExpSmoothing(
        series,
        initialization_method="estimated",
    )

    fitted = model.fit(optimized=True)

    if not np.isfinite(fitted.fittedvalues).all():
        raise ForecastingError("The forecasting model produced invalid values.")

    return fitted, "Simple Exponential Smoothing"


def _calculate_metrics(
    series: pd.Series,
    frequency: Frequency,
) -> dict:
    """
    Perform expanding-window, one-step-ahead validation.
    Each validation prediction uses only earlier observations.
    """

    if len(series) < 5:
        return {
            "mae": None,
            "rmse": None,
            "mape": None,
        }

    actual_values = []
    predicted_values = []

    minimum_training_size = max(3, min(7, len(series) // 2))

    for position in range(minimum_training_size, len(series)):
        training = series.iloc[:position]
        actual = float(series.iloc[position])

        try:
            fitted, _ = _fit_model(training, frequency)
            predicted = float(np.asarray(fitted.forecast(1))[0])

            if not math.isfinite(predicted):
                continue

            predicted_values.append(max(0.0, predicted))
            actual_values.append(actual)

        except (ValueError, np.linalg.LinAlgError):
            continue

    if not actual_values:
        return {
            "mae": None,
            "rmse": None,
            "mape": None,
        }

    errors = np.asarray(actual_values) - np.asarray(predicted_values)

    mae = float(np.mean(np.abs(errors)))
    rmse = float(np.sqrt(np.mean(errors ** 2)))

    # MAPE is undefined when actual consumption is zero.
    nonzero_mask = np.asarray(actual_values) != 0

    mape = None

    if nonzero_mask.any():
        mape = float(
            np.mean(
                np.abs(
                    errors[nonzero_mask]
                    / np.asarray(actual_values)[nonzero_mask]
                )
            )
            * 100
        )

    return {
        "mae": mae,
        "rmse": rmse,
        "mape": mape,
    }


def generate_forecast(
    dataframe: pd.DataFrame,
    frequency: Frequency,
    horizon: int,
) -> dict:
    """
    Generate future consumption predictions and approximate
    95% prediction intervals.
    """

    if not 1 <= horizon <= 365:
        raise ForecastingError("Forecast horizon must be between 1 and 365.")

    if "consumption" not in dataframe.columns:
        raise ForecastingError(
            "Historical data must contain a consumption column."
        )

    series = _validate_series(
        dataframe["consumption"],
        frequency,
    )

    if len(series) < 3:
        raise ForecastingError(
            "At least three complete historical periods are required."
        )

    fitted, model_name = _fit_model(series, frequency)

    predictions = np.asarray(
        fitted.forecast(horizon),
        dtype=float,
    )

    if len(predictions) != horizon or not np.isfinite(predictions).all():
        raise ForecastingError(
            "The forecasting model produced invalid predictions."
        )

    predictions = np.maximum(predictions, 0.0)

    residuals = (
        series.to_numpy(dtype=float)
        - np.asarray(fitted.fittedvalues, dtype=float)
    )

    residuals = residuals[np.isfinite(residuals)]

    if len(residuals) > 1:
        residual_std = float(np.std(residuals, ddof=1))
    else:
        residual_std = 0.0

    if not math.isfinite(residual_std):
        residual_std = 0.0

    # Approximate 95% prediction intervals. Uncertainty
    # expands with the forecast horizon.
    uncertainty = 1.96 * residual_std * np.sqrt(
        np.arange(1, horizon + 1)
    )

    lower_bounds = np.maximum(0.0, predictions - uncertainty)
    upper_bounds = predictions + uncertainty

    future_index = pd.date_range(
        start=series.index[-1],
        periods=horizon + 1,
        freq=PANDAS_FREQUENCIES[frequency],
    )[1:]

    forecast_rows = []

    for timestamp, predicted, lower, upper in zip(
        future_index,
        predictions,
        lower_bounds,
        upper_bounds,
    ):
        forecast_rows.append({
            "timestamp": timestamp.to_pydatetime(),
            "predicted_consumption": float(predicted),
            "lower_bound": float(lower),
            "upper_bound": float(upper),
        })

    return {
        "model_name": model_name,
        "predictions": forecast_rows,
        "metrics": _calculate_metrics(series, frequency),
    }

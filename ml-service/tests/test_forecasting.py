
import unittest

import numpy as np
import pandas as pd

from app.services.forecasting import (
    ForecastingError,
    generate_forecast,
)


class TestForecasting(unittest.TestCase):

    def make_daily_data(self, periods=60):
        np.random.seed(42)

        dates = pd.date_range(
            "2026-10-01",
            periods=periods,
            freq="D",
            tz="UTC",
        )

        values = [
            120 + i * 0.5
            + 15 * np.sin(2 * np.pi * i / 7)
            + np.random.normal(0, 2)
            for i in range(periods)
        ]

        return pd.DataFrame(
            {"consumption": values},
            index=dates,
        )

    def test_daily_forecast_returns_requested_horizon(self):
        result = generate_forecast(
            self.make_daily_data(),
            "DAILY",
            7,
        )

        self.assertEqual(len(result["predictions"]), 7)
        self.assertIn("Holt-Winters", result["model_name"])

    def test_predictions_are_non_negative(self):
        result = generate_forecast(
            self.make_daily_data(),
            "DAILY",
            7,
        )

        for prediction in result["predictions"]:
            self.assertGreaterEqual(
                prediction["predicted_consumption"], 0
            )

    def test_prediction_bounds_are_valid(self):
        result = generate_forecast(
            self.make_daily_data(),
            "DAILY",
            7,
        )

        for prediction in result["predictions"]:
            self.assertLessEqual(
                prediction["lower_bound"],
                prediction["predicted_consumption"],
            )

            self.assertLessEqual(
                prediction["predicted_consumption"],
                prediction["upper_bound"],
            )

    def test_metrics_are_returned(self):
        result = generate_forecast(
            self.make_daily_data(),
            "DAILY",
            7,
        )

        metrics = result["metrics"]

        self.assertIsNotNone(metrics["mae"])
        self.assertIsNotNone(metrics["rmse"])
        self.assertIsNotNone(metrics["mape"])

        self.assertGreaterEqual(metrics["mae"], 0)
        self.assertGreaterEqual(metrics["rmse"], 0)
        self.assertGreaterEqual(metrics["mape"], 0)

    def test_missing_periods_are_rejected(self):
        dataframe = self.make_daily_data()

        dataframe.iloc[10, dataframe.columns.get_loc("consumption")] = np.nan

        with self.assertRaises(ForecastingError):
            generate_forecast(dataframe, "DAILY", 7)

    def test_negative_consumption_is_rejected(self):
        dataframe = self.make_daily_data()
        dataframe.iloc[10, dataframe.columns.get_loc("consumption")] = -10

        with self.assertRaises(ForecastingError):
            generate_forecast(dataframe, "DAILY", 7)

    def test_insufficient_history_is_rejected(self):
        dataframe = self.make_daily_data(periods=2)

        with self.assertRaises(ForecastingError):
            generate_forecast(dataframe, "DAILY", 7)

    def test_forecast_horizon_limit_is_enforced(self):
        with self.assertRaises(ForecastingError):
            generate_forecast(
                self.make_daily_data(),
                "DAILY",
                366,
            )


if __name__ == "__main__":
    unittest.main()

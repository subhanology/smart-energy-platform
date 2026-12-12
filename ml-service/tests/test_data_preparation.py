import unittest
from pydantic import ValidationError
from datetime import datetime, timezone

import pandas as pd

from app.schemas.common import ConsumptionPoint
from app.services.data_preparation import (
    DataPreparationError,
    prepare_consumption_data,
)


class TestDataPreparation(unittest.TestCase):

    def make_history(self, records):
        return [
            ConsumptionPoint(
                timestamp=datetime(2026, 12, day, tzinfo=timezone.utc),
                consumption=value,
            )
            for day, value in records
        ]

    def test_daily_aggregation_and_missing_period(self):
        history = self.make_history(
            [
                (1, 100),
                (2, 110),
                (4, 120),
            ]
        )

        df, report = prepare_consumption_data(history, "DAILY")

        self.assertEqual(len(df), 4)
        self.assertEqual(report["available_periods"], 3)
        self.assertEqual(report["missing_periods"], 1)
        self.assertTrue(pd.isna(df.iloc[2]["consumption"]))
        self.assertTrue(df.iloc[2]["is_missing"])

    def test_weekly_aggregation(self):
        history = self.make_history(
            [
                (1, 100),
                (2, 110),
                (8, 120),
                (15, 130),
            ]
        )

        df, report = prepare_consumption_data(history, "WEEKLY")

        self.assertEqual(df["consumption"].tolist(), [210.0, 120.0, 130.0])
        self.assertEqual(report["total_consumption"], 460.0)

    def test_monthly_aggregation(self):
        history = self.make_history(
            [
                (1, 100),
                (2, 110),
                (8, 120),
                (15, 130),
            ]
        )

        df, report = prepare_consumption_data(history, "MONTHLY")

        self.assertEqual(len(df), 1)
        self.assertEqual(df.iloc[0]["consumption"], 460.0)

    def test_duplicate_timestamps_are_rejected(self):
        history = self.make_history(
            [
                (1, 100),
                (1, 110),
            ]
        )

        with self.assertRaises(DataPreparationError):
            prepare_consumption_data(history, "DAILY")

    def test_negative_consumption_is_rejected(self):
        with self.assertRaises(ValidationError):
            self.make_history([
                (1, 100),
                (2, -50),
            ])

    def test_insufficient_history_is_rejected(self):
        history = self.make_history(
            [
                (1, 100),
            ]
        )

        with self.assertRaises(DataPreparationError):
            prepare_consumption_data(history, "DAILY")


if __name__ == "__main__":
    unittest.main()


import unittest
from datetime import datetime, timedelta, timezone

import numpy as np

from app.schemas.common import ConsumptionPoint
from app.services.anomaly_detection import (
    AnomalyDetectionError,
    detect_anomalies,
)


class TestAnomalyDetection(unittest.TestCase):

    def make_history(self, values):
        start = datetime(2026, 11, 1, tzinfo=timezone.utc)

        return [
            ConsumptionPoint(
                timestamp=start + timedelta(days=i),
                consumption=float(value),
            )
            for i, value in enumerate(values)
        ]

    def make_normal_values(self):
        np.random.seed(42)
        return [
            120 + np.random.normal(0, 5)
            for _ in range(29)
        ]

    def test_detects_unusually_high_consumption(self):
        values = self.make_normal_values()
        values.append(250)

        result = detect_anomalies(self.make_history(values))

        self.assertTrue(result["anomalies"])

        high_anomalies = [
            item for item in result["anomalies"]
            if item["actual_consumption"] == 250
        ]

        self.assertTrue(high_anomalies)
        self.assertEqual(high_anomalies[0]["severity"], "HIGH")

    def test_detects_unusually_low_consumption(self):
        values = self.make_normal_values()
        values.append(5)

        result = detect_anomalies(self.make_history(values))

        self.assertTrue(result["anomalies"])

        low_anomalies = [
            item for item in result["anomalies"]
            if item["actual_consumption"] == 5
        ]

        self.assertTrue(low_anomalies)

    def test_filters_small_normal_fluctuations(self):
        values = self.make_normal_values()
        values.append(121)

        result = detect_anomalies(self.make_history(values))

        self.assertFalse(result["anomalies"])

    def test_insufficient_history_is_rejected(self):
        values = [120, 121, 119, 122, 118]

        with self.assertRaises(AnomalyDetectionError):
            detect_anomalies(self.make_history(values))

    def test_constant_history_returns_no_anomalies(self):
        values = [120] * 30

        result = detect_anomalies(self.make_history(values))

        self.assertEqual(result["anomalies"], [])
        self.assertIn("almost no variation", result["message"])

    def test_duplicate_timestamps_are_rejected(self):
        history = self.make_history(self.make_normal_values() + [250])

        history[-1] = ConsumptionPoint(
            timestamp=history[-2].timestamp,
            consumption=250,
        )

        with self.assertRaises(AnomalyDetectionError):
            detect_anomalies(history)

    def test_anomaly_scores_and_severity_are_valid(self):
        values = self.make_normal_values()
        values.append(250)

        result = detect_anomalies(self.make_history(values))

        for anomaly in result["anomalies"]:
            self.assertGreaterEqual(anomaly["anomaly_score"], 0)
            self.assertLessEqual(anomaly["anomaly_score"], 1)

            self.assertIn(
                anomaly["severity"],
                ["LOW", "MEDIUM", "HIGH"],
            )


if __name__ == "__main__":
    unittest.main()

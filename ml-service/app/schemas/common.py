from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


ScopeType = Literal["METER", "BUILDING", "DEPARTMENT", "ORGANIZATION"]

Frequency = Literal["DAILY", "WEEKLY", "MONTHLY"]

AnomalySeverity = Literal["LOW", "MEDIUM", "HIGH"]


class APIModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ConsumptionPoint(APIModel):
    timestamp: datetime
    consumption: float = Field(ge=0, allow_inf_nan=False)

    @field_validator("timestamp")
    @classmethod
    def timestamp_must_be_timezone_aware(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Timestamp must include a timezone.")
        return value


class HistoricalSeries(APIModel):
    history: list[ConsumptionPoint] = Field(min_length=2)

    @model_validator(mode="after")
    def validate_chronological_order(self):
        timestamps = [point.timestamp for point in self.history]

        if timestamps != sorted(timestamps):
            raise ValueError("Historical data must be ordered chronologically.")

        if len(timestamps) != len(set(timestamps)):
            raise ValueError("Historical data cannot contain duplicate timestamps.")

        return self

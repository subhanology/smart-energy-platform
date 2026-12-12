from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.common import (
    APIModel,
    ConsumptionPoint,
    HistoricalSeries,
    ScopeType,
)


class AnomalyDetectionRequest(HistoricalSeries):
    history: list[ConsumptionPoint] = Field(min_length=3)

    organization_id: UUID
    scope_type: ScopeType
    scope_id: UUID

    unit: str = Field(min_length=1, max_length=20)


class DetectedAnomaly(APIModel):
    timestamp: datetime

    actual_consumption: float = Field(ge=0)
    expected_consumption: float = Field(ge=0)

    anomaly_score: float = Field(ge=0, le=1)

    severity: Literal["LOW", "MEDIUM", "HIGH"]

    explanation: str = Field(min_length=1)


class AnomalyDetectionResponse(APIModel):
    status: Literal["COMPLETED", "INSUFFICIENT_DATA"]

    organization_id: UUID
    scope_type: ScopeType
    scope_id: UUID

    unit: str
    generated_at: datetime

    anomalies: list[DetectedAnomaly] = Field(default_factory=list)
    message: str | None = None

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.common import (
    APIModel,
    ConsumptionPoint,
    Frequency,
    HistoricalSeries,
    ScopeType,
)


class ForecastRequest(HistoricalSeries):
    organization_id: UUID
    scope_type: ScopeType
    scope_id: UUID

    unit: str = Field(min_length=1, max_length=20)
    frequency: Frequency = "DAILY"

    horizon: int = Field(default=30, ge=1, le=365)


class ForecastPrediction(APIModel):
    timestamp: datetime
    predicted_consumption: float = Field(ge=0)
    lower_bound: float = Field(ge=0)
    upper_bound: float = Field(ge=0)


class ForecastMetrics(APIModel):
    mae: float | None = Field(default=None, ge=0)
    rmse: float | None = Field(default=None, ge=0)
    mape: float | None = Field(default=None, ge=0)


class ForecastResponse(APIModel):
    status: Literal["COMPLETED", "INSUFFICIENT_DATA"]

    organization_id: UUID
    scope_type: ScopeType
    scope_id: UUID

    unit: str
    frequency: Frequency

    model_name: str | None = None
    generated_at: datetime

    predictions: list[ForecastPrediction] = Field(default_factory=list)
    metrics: ForecastMetrics | None = None
    message: str | None = None

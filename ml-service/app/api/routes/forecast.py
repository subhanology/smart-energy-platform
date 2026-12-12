
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status

from app.schemas.forecast import (
    ForecastRequest,
    ForecastResponse,
    ForecastMetrics,
    ForecastPrediction,
)
from app.services.data_preparation import (
    DataPreparationError,
    prepare_consumption_data,
)
from app.services.forecasting import (
    ForecastingError,
    generate_forecast,
)

router = APIRouter(tags=["Forecasting"])


@router.post(
    "/forecast",
    response_model=ForecastResponse,
)
def create_forecast(request: ForecastRequest):

    try:
        dataframe, report = prepare_consumption_data(
            request.history,
            request.frequency,
        )

        if report["missing_periods"] > 0:
            return ForecastResponse(
                status="INSUFFICIENT_DATA",
                organization_id=request.organization_id,
                scope_type=request.scope_type,
                scope_id=request.scope_id,
                unit=request.unit,
                frequency=request.frequency,
                generated_at=datetime.now(timezone.utc),
                message=(
                    "Historical data contains missing periods. "
                    "Complete or review the historical data before forecasting."
                ),
            )

        if report["available_periods"] < 3:
            return ForecastResponse(
                status="INSUFFICIENT_DATA",
                organization_id=request.organization_id,
                scope_type=request.scope_type,
                scope_id=request.scope_id,
                unit=request.unit,
                frequency=request.frequency,
                generated_at=datetime.now(timezone.utc),
                message="At least three complete periods are required.",
            )

        result = generate_forecast(
            dataframe,
            request.frequency,
            request.horizon,
        )

        return ForecastResponse(
            status="COMPLETED",
            organization_id=request.organization_id,
            scope_type=request.scope_type,
            scope_id=request.scope_id,
            unit=request.unit,
            frequency=request.frequency,
            model_name=result["model_name"],
            generated_at=datetime.now(timezone.utc),
            predictions=[
                ForecastPrediction(**prediction)
                for prediction in result["predictions"]
            ],
            metrics=ForecastMetrics(**result["metrics"]),
        )

    except (DataPreparationError, ForecastingError) as exc:
        return ForecastResponse(
            status="INSUFFICIENT_DATA",
            organization_id=request.organization_id,
            scope_type=request.scope_type,
            scope_id=request.scope_id,
            unit=request.unit,
            frequency=request.frequency,
            generated_at=datetime.now(timezone.utc),
            message=str(exc),
        )

    except (ValueError, ArithmeticError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

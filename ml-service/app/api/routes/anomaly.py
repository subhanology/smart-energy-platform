
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status

from app.schemas.anomaly import (
    AnomalyDetectionRequest,
    AnomalyDetectionResponse,
    DetectedAnomaly,
)
from app.services.anomaly_detection import (
    AnomalyDetectionError,
    detect_anomalies as run_anomaly_detection,
)

router = APIRouter(tags=["Anomaly Detection"])


@router.post(
    "/anomalies",
    response_model=AnomalyDetectionResponse,
)
def detect_anomalies(request: AnomalyDetectionRequest):

    try:
        result = run_anomaly_detection(request.history)

        return AnomalyDetectionResponse(
            status="COMPLETED",
            organization_id=request.organization_id,
            scope_type=request.scope_type,
            scope_id=request.scope_id,
            unit=request.unit,
            generated_at=datetime.now(timezone.utc),
            anomalies=[
                DetectedAnomaly(**anomaly)
                for anomaly in result["anomalies"]
            ],
            message=result["message"],
        )

    except AnomalyDetectionError as exc:
        return AnomalyDetectionResponse(
            status="INSUFFICIENT_DATA",
            organization_id=request.organization_id,
            scope_type=request.scope_type,
            scope_id=request.scope_id,
            unit=request.unit,
            generated_at=datetime.now(timezone.utc),
            anomalies=[],
            message=str(exc),
        )

    except (ValueError, ArithmeticError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

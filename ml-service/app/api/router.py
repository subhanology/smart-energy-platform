from fastapi import APIRouter

from app.api.routes import anomaly, forecast

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(forecast.router)
api_router.include_router(anomaly.router)

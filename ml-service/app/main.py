from fastapi import FastAPI

from app.api.router import api_router

app = FastAPI(
    title="Smart Energy ML Service",
    description=(
        "AI forecasting and abnormal energy usage detection "
        "for the Smart Energy Management Platform."
    ),
    version="1.0.0",
)

app.include_router(api_router)


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": "smart-energy-ml-service",
    }

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.users import router as users_router
from app.api.v1.endpoints.events import router as events_router


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.PROJECT_NAME,
        version=settings.VERSION,
        openapi_url=f"{settings.API_V1_STR}/openapi.json",
    )

    # Set all CORS enabled origins
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  # Restrict this in production to specific origins
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["Health"])
    async def health_check():
        """
        Health check endpoint for Docker container health check and monitoring systems.
        """
        return {
            "status": "ok",
            "project": settings.PROJECT_NAME,
            "version": settings.VERSION,
        }

    # Include API v1 Routers
    app.include_router(
        auth_router, prefix=f"{settings.API_V1_STR}/auth", tags=["Authentication"]
    )
    app.include_router(
        users_router, prefix=f"{settings.API_V1_STR}/users", tags=["Users"]
    )
    app.include_router(
        events_router, prefix=f"{settings.API_V1_STR}/events", tags=["Events"]
    )

    return app


app = create_app()

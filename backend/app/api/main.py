from fastapi import APIRouter

from app.api.routes import (
    admin,
    alerts,
    all_good,
    auth,
    demo,
    incidents,
    media,
    observer_checkins,
    polling_units,
    reports,
    utils,
)

api_router = APIRouter()
api_router.include_router(utils.router)
api_router.include_router(auth.router)
api_router.include_router(polling_units.router)
api_router.include_router(observer_checkins.router)
api_router.include_router(all_good.router)
api_router.include_router(incidents.router)
api_router.include_router(reports.router)
api_router.include_router(alerts.router)
api_router.include_router(media.router)
api_router.include_router(admin.router)
api_router.include_router(demo.router)

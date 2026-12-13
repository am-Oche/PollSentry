import mimetypes
from uuid import UUID

from fastapi import APIRouter
from fastapi.responses import FileResponse, RedirectResponse

from app.api.deps import SessionDep
from app.core.errors import ApiError
from app.models.tables import Report
from app.services.storage import StorageDep

router = APIRouter(prefix="/media", tags=["Media"])


@router.get("/{bucket}/{report_id}/{filename}", response_model=None)
async def stream_media_file(
    bucket: str,
    report_id: UUID,
    filename: str,
    storage: StorageDep,
    session: SessionDep,
) -> FileResponse | RedirectResponse:
    """Serve private media playback/view through the app (photos, videos, voice)."""
    report = session.get(Report, report_id)
    if report is not None and report.status == "withdrawn":
        raise ApiError(404, "MEDIA_NOT_FOUND", "Media file not found.")
    signed_url = await storage.create_signed_media_url(bucket, str(report_id), filename)
    if signed_url:
        return RedirectResponse(
            signed_url, status_code=307, headers={"Cache-Control": "no-store"}
        )
    path = storage.resolve_local_file(bucket, str(report_id), filename)
    media_type, _ = mimetypes.guess_type(str(path))
    return FileResponse(
        path=path,
        media_type=media_type or "application/octet-stream",
        filename=path.name,
    )

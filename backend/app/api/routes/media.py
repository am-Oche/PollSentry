import mimetypes
from uuid import UUID

from fastapi import APIRouter
from fastapi.responses import FileResponse, RedirectResponse

from app.services.storage import StorageDep

router = APIRouter(prefix="/media", tags=["Media"])


@router.get("/{bucket}/{report_id}/{filename}", response_model=None)
async def stream_media_file(
    bucket: str,
    report_id: UUID,
    filename: str,
    storage: StorageDep,
) -> FileResponse | RedirectResponse:
    """Serve private media playback/view through the app (photos, videos, voice)."""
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

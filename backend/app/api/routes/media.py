import mimetypes
from uuid import UUID

from fastapi import APIRouter
from fastapi.responses import FileResponse

from app.services.storage import StorageDep

router = APIRouter(prefix="/media", tags=["Media"])


@router.get("/{bucket}/{report_id}/{filename}")
async def stream_media_file(
    bucket: str,
    report_id: UUID,
    filename: str,
    storage: StorageDep,
) -> FileResponse:
    """Serve private media playback/view through the app (photos, videos, voice)."""
    path = storage.resolve_local_file(bucket, str(report_id), filename)
    media_type, _ = mimetypes.guess_type(str(path))
    return FileResponse(
        path=path,
        media_type=media_type or "application/octet-stream",
        filename=path.name,
    )

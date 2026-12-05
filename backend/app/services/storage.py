import hashlib
from dataclasses import dataclass
from pathlib import Path
from typing import Annotated

from fastapi import Depends, UploadFile

from app.core.config import settings

BUCKET_BY_TYPE = {
    "photo": "photos",
    "video": "videos",
    "voice": "voice",
}


def compute_sha256_bytes(content: bytes) -> str:
    """Compute SHA-256 hex digest of uploaded media bytes."""
    return hashlib.sha256(content).hexdigest()


@dataclass
class StoredMedia:
    file_type: str
    storage_url: str
    sha256: str


class StorageService:
    """Uploads report media to private Supabase Storage or local dev fallback."""

    def __init__(self, local_root: Path | None = None) -> None:
        self.local_root = local_root or (
            Path(__file__).resolve().parents[2] / ".local_storage"
        )

    def _is_supabase_configured(self) -> bool:
        return (
            bool(settings.SUPABASE_URL)
            and bool(settings.SUPABASE_KEY)
            and settings.SUPABASE_KEY != "local-dev-placeholder"
        )

    async def save_media(
        self,
        *,
        report_id: str,
        file_type: str,
        upload: UploadFile,
    ) -> StoredMedia:
        content = await upload.read()
        digest = compute_sha256_bytes(content)
        bucket = BUCKET_BY_TYPE[file_type]
        ext = Path(upload.filename or f"{file_type}.bin").suffix or ".bin"
        object_path = f"{report_id}/{file_type}-{digest[:12]}{ext}"

        if self._is_supabase_configured():
            from supabase._async.client import create_client

            client = await create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
            await client.storage.from_(bucket).upload(
                object_path,
                content,
                file_options={"content-type": upload.content_type or "application/octet-stream"},
            )
            signed = await client.storage.from_(bucket).create_signed_url(
                object_path, 3600
            )
            url = (
                signed.get("signedURL")
                or signed.get("signedUrl")
                or f"supabase://{bucket}/{object_path}"
            )
            return StoredMedia(file_type=file_type, storage_url=url, sha256=digest)

        dest = self.local_root / bucket / object_path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(content)
        return StoredMedia(
            file_type=file_type,
            storage_url=f"https://storage.pollsentry.local/{bucket}/{object_path}",
            sha256=digest,
        )


def get_storage_service() -> StorageService:
    return StorageService()


StorageDep = Annotated[StorageService, Depends(get_storage_service)]

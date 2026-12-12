import hashlib
import mimetypes
import secrets
from dataclasses import dataclass
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, UploadFile

from app.core.config import settings
from app.core.errors import ApiError

PRIVATE_BUCKETS: tuple[str, ...] = ("photos", "videos", "voice")

BUCKET_BY_TYPE: dict[str, str] = {
    "photo": "photos",
    "video": "videos",
    "voice": "voice",
}

ALLOWED_MIME_PREFIXES: dict[str, tuple[str, ...]] = {
    "photo": ("image/",),
    "video": ("video/",),
    "voice": ("audio/", "video/webm"),
}


def compute_sha256_bytes(content: bytes) -> str:
    """Compute SHA-256 hex digest of uploaded media bytes."""
    return hashlib.sha256(content).hexdigest()


@dataclass
class StoredMedia:
    file_type: str
    bucket: str
    object_path: str
    storage_url: str
    sha256: str


class StorageService:
    """Uploads report media to the 3 private Supabase Storage buckets or local dev store."""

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

    def _validate_upload(self, file_type: str, upload: UploadFile, content: bytes) -> str:
        if not content:
            raise ApiError(422, "VALIDATION_ERROR", f"Uploaded {file_type} file is empty.")

        content_type = (upload.content_type or "").lower().split(";")[0].strip()
        if not content_type and upload.filename:
            guessed, _ = mimetypes.guess_type(upload.filename)
            content_type = (guessed or "").lower()

        prefixes = ALLOWED_MIME_PREFIXES[file_type]
        if content_type and not any(content_type.startswith(p) for p in prefixes):
            raise ApiError(
                422,
                "VALIDATION_ERROR",
                f"Unsupported content-type '{content_type}' for {file_type}.",
            )
        return content_type or "application/octet-stream"

    async def ensure_private_buckets(self, supabase_client: Any) -> list[str]:
        """Ensure the 3 private Supabase buckets (photos, videos, voice) exist."""
        existing = await supabase_client.storage.list_buckets()
        existing_names = {
            getattr(b, "name", None) or (b.get("name") if isinstance(b, dict) else None)
            for b in (existing or [])
        }
        created: list[str] = []
        for bucket in PRIVATE_BUCKETS:
            if bucket not in existing_names:
                await supabase_client.storage.create_bucket(
                    bucket, options={"public": False}
                )
                created.append(bucket)
        return created

    async def save_bytes(
        self,
        *,
        report_id: str,
        file_type: str,
        filename: str,
        content: bytes,
        content_type: str = "image/jpeg",
    ) -> str:
        """Persist derived media bytes (e.g. blurred public photo) in private storage."""
        bucket = BUCKET_BY_TYPE[file_type]
        object_path = f"{report_id}/{filename}"

        if self._is_supabase_configured():
            from supabase._async.client import create_client

            client = await create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
            await client.storage.from_(bucket).upload(
                object_path,
                content,
                file_options={"content-type": content_type},
            )
            # Signed links expire, so store the app path; GET /media signs on demand.
            return f"/media/{bucket}/{object_path}"

        dest = self.local_root / bucket / object_path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(content)
        return f"/media/{bucket}/{object_path}"

    async def save_media_bytes(
        self,
        *,
        report_id: str,
        file_type: str,
        filename: str,
        content_type: str,
        content: bytes,
    ) -> StoredMedia:
        digest = compute_sha256_bytes(content)
        bucket = BUCKET_BY_TYPE[file_type]
        ext = Path(filename or f"{file_type}.bin").suffix or ".bin"
        # Random part: an original must not be guessable from its blurred copy's URL.
        object_name = f"{file_type}-{digest[:12]}-{secrets.token_hex(16)}{ext}"
        url = await self.save_bytes(
            report_id=report_id,
            file_type=file_type,
            filename=object_name,
            content=content,
            content_type=content_type,
        )
        return StoredMedia(
            file_type=file_type,
            bucket=bucket,
            object_path=f"{report_id}/{object_name}",
            storage_url=url,
            sha256=digest,
        )

    async def save_media(
        self,
        *,
        report_id: str,
        file_type: str,
        upload: UploadFile,
    ) -> StoredMedia:
        content = await upload.read()
        content_type = self._validate_upload(file_type, upload, content)
        return await self.save_media_bytes(
            report_id=report_id,
            file_type=file_type,
            filename=upload.filename or f"{file_type}.bin",
            content_type=content_type,
            content=content,
        )

    async def create_signed_media_url(
        self, bucket: str, report_id: str, filename: str
    ) -> str | None:
        """Return a fresh 1-hour Supabase link, or None when using the local store."""
        if bucket not in PRIVATE_BUCKETS:
            raise ApiError(404, "MEDIA_NOT_FOUND", "Unknown media bucket.")
        if not self._is_supabase_configured():
            return None

        from supabase._async.client import create_client

        client = await create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
        try:
            signed = await client.storage.from_(bucket).create_signed_url(
                f"{report_id}/{filename}", 3600
            )
        except Exception as exc:
            raise ApiError(404, "MEDIA_NOT_FOUND", "Media file not found.") from exc
        url = signed.get("signedURL")
        if not url:
            raise ApiError(404, "MEDIA_NOT_FOUND", "Media file not found.")
        return url

    async def read_media_bytes(self, storage_url: str) -> bytes | None:
        """Read bytes for a stored /media/<bucket>/<report_id>/<filename> path."""
        prefix = "/media/"
        if not storage_url.startswith(prefix):
            return None
        parts = storage_url[len(prefix) :].split("/", 2)
        if len(parts) != 3:
            return None
        if self._is_supabase_configured():
            from supabase._async.client import create_client

            client = await create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
            try:
                return await client.storage.from_(parts[0]).download(
                    f"{parts[1]}/{parts[2]}"
                )
            except Exception:
                return None
        path = self.resolve_local_file(parts[0], parts[1], parts[2])
        return path.read_bytes()

    def resolve_local_file(self, bucket: str, report_id: str, filename: str) -> Path:
        if bucket not in PRIVATE_BUCKETS:
            raise ApiError(404, "MEDIA_NOT_FOUND", "Unknown media bucket.")
        bucket_root = (self.local_root / bucket).resolve()
        candidate = (bucket_root / report_id / filename).resolve()
        if not candidate.is_relative_to(bucket_root) or not candidate.is_file():
            raise ApiError(404, "MEDIA_NOT_FOUND", "Media file not found.")
        return candidate


def get_storage_service() -> StorageService:
    return StorageService()


StorageDep = Annotated[StorageService, Depends(get_storage_service)]

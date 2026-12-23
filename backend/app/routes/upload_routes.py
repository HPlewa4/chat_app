from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Response
from fastapi.responses import StreamingResponse
from gridfs.errors import NoFile

from app.database import avatars_collection, files_bucket
from app.routes.user_routes import ALLOWED_IMAGE_TYPES


router = APIRouter()


@router.get("/avatars/{filename}")
async def get_avatar(filename: str):
    avatar = await avatars_collection.find_one(
        {"filename": filename},
        {"_id": 0, "content_type": 1, "data": 1},
    )

    if not avatar:
        raise HTTPException(status_code=404, detail="Avatar not found")

    return Response(
        content=avatar["data"],
        media_type=avatar["content_type"],
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


def content_disposition(kind: str, filename: str) -> str:
    ascii_name = filename.encode("ascii", "ignore").decode() or "file"
    return f'{kind}; filename="{ascii_name}"; filename*=UTF-8\'\'{quote(filename)}'


@router.get("/files/{file_id}")
async def get_file(file_id: str, download: bool = False):
    try:
        grid_out = await files_bucket().open_download_stream(file_id)
    except NoFile:
        raise HTTPException(status_code=404, detail="File not found")

    content_type = (grid_out.metadata or {}).get("content_type", "application/octet-stream")

    # Only known image types are ever shown in the browser; everything else
    # (HTML, SVG, PDF...) is forced to download so it can't run on our domain.
    inline = not download and content_type in ALLOWED_IMAGE_TYPES
    if not inline:
        content_type = "application/octet-stream"

    async def chunks():
        while chunk := await grid_out.readchunk():
            yield chunk

    return StreamingResponse(
        chunks(),
        media_type=content_type,
        headers={
            "Content-Disposition": content_disposition("inline" if inline else "attachment", grid_out.filename),
            "Content-Length": str(grid_out.length),
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "Cache-Control": "private, max-age=31536000, immutable",
        },
    )

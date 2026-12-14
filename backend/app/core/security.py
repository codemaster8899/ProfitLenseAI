from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

SAFE_SITE = {"same-origin", "none"}


class SameOriginWriteMiddleware(BaseHTTPMiddleware):
    """Reject browser writes that declare a foreign site.

    A missing Sec-Fetch-Site header is allowed so same-process tests and
    server-side proxies keep working. Do not compare Origin with Host.
    """

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
            length = request.headers.get("content-length")
            if length is not None and length.isdigit():
                from app.core.config import get_settings

                if int(length) > get_settings().max_request_bytes:
                    return JSONResponse(
                        status_code=413,
                        content={
                            "code": "request_too_large",
                            "message_key": "errors.request_too_large",
                            "details": {},
                        },
                    )
            site = request.headers.get("sec-fetch-site")
            if site is not None and site.lower() not in SAFE_SITE:
                return JSONResponse(
                    status_code=403,
                    content={
                        "code": "cross_site_write_blocked",
                        "message_key": "errors.cross_site_write_blocked",
                        "details": {},
                    },
                )
        return await call_next(request)

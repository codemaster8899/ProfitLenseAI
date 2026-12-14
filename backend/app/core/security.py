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

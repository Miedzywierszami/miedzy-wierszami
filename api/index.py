import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend"))

from server import app as _fastapi_app  # noqa: E402


async def app(scope, receive, send):
    # Tymczasowa diagnostyka sciezki (usuniemy po naprawie)
    if scope["type"] == "http" and b"__dbg=1" in scope.get("query_string", b""):
        hdrs = {k.decode().lower(): v.decode() for k, v in scope["headers"]}
        safe = {k: v for k, v in hdrs.items() if k.startswith("x-vercel") or k in ("host", "x-forwarded-host")}
        body = json.dumps({"path": scope.get("path"), "raw_path": (scope.get("raw_path") or b"").decode(), "root_path": scope.get("root_path"), "headers": safe}).encode()
        await send({"type": "http.response.start", "status": 200, "headers": [(b"content-type", b"application/json")]})
        await send({"type": "http.response.body", "body": body})
        return
    await _fastapi_app(scope, receive, send)

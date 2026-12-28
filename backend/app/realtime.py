import logging
from collections import defaultdict
from typing import Iterable

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.auth import username_from_token

router = APIRouter()

_connections: dict[str, set[WebSocket]] = defaultdict(set)

AUTH_FAILED = 4401

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = Query("")):
    await websocket.accept()
    username = username_from_token(token)
    if not username:
        await websocket.close(code=AUTH_FAILED)
        return

    _connections[username].add(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        _connections[username].discard(websocket)
        if not _connections[username]:
            del _connections[username]


async def notify(usernames: Iterable[str], event: dict):
    for username in set(usernames):
        for ws in list(_connections.get(username, ())):
            try:
                await ws.send_json(event)
            except Exception:
                logging.debug("Dropping a dead WebSocket for %s", username)
                _connections[username].discard(ws)

# sdk/tracker.py
import httpx
import asyncio
import uuid
import requests
from datetime import datetime, timezone
from typing import Optional


class InsightTracker:
    """
    SDK client gửi event tới InsightStream API.
    - track(): async, dùng cho FastAPI/asyncio
    - track_sync(): sync, dùng cho Flask hoặc script thường
    """

    def __init__(self, api_url: str, project_id: str):
        self.api_url = api_url.rstrip("/")
        self.project_id = project_id
        self._async_client: Optional[httpx.AsyncClient] = None

    def _build_payload(self, event_name: str, properties: dict, user_id: Optional[str]) -> dict:
        return {
            "event_name": event_name,
            "properties": properties or {},
            "user_id": user_id,
            "project_id": self.project_id,
            "event_id": str(uuid.uuid4()),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    async def track(self, event_name: str, properties: dict, user_id: Optional[str] = None):
        """Async fire-and-forget. SDK không được crash app của bạn."""
        if self._async_client is None:
            self._async_client = httpx.AsyncClient(timeout=5.0)
        payload = self._build_payload(event_name, properties, user_id)
        asyncio.create_task(self._send_async(payload))

    async def _send_async(self, payload: dict):
        try:
            await self._async_client.post(f"{self.api_url}/api/events", json=payload)
        except Exception:
            pass  # silent fail

    def track_sync(self, event_name: str, properties: dict, user_id: Optional[str] = None):
        """Sync, dùng cho Flask/script."""
        payload = self._build_payload(event_name, properties, user_id)
        try:
            requests.post(f"{self.api_url}/api/events", json=payload, timeout=5)
        except Exception:
            pass  # silent fail
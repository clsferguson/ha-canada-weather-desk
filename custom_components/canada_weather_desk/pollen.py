"""On-demand, memory-only cache used exclusively for Google Pollen."""

import asyncio
from datetime import date
from time import monotonic

import aiohttp

from homeassistant.const import CONF_API_KEY
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_call_later

from .const import CONF_POLLEN_ENABLED

TTL = 80 * 60
TYPES = {"TREE", "GRASS", "WEED"}
URL = "https://pollen.googleapis.com/v1/forecast:lookup"


def forecast_rows(content):
    """Return only the indices the popup displays, with missing distinct from zero."""
    days = content.get("dailyInfo") if isinstance(content, dict) else None
    if not isinstance(days, list):
        return []
    rows = []
    for entry in days[:5]:
        if not isinstance(entry, dict) or not isinstance(entry.get("date"), dict):
            continue
        try:
            raw_date = entry["date"]
            label = date(raw_date["year"], raw_date["month"], raw_date["day"]).isoformat()
        except (KeyError, TypeError, ValueError):
            continue
        row = {"date": label}
        items = entry.get("pollenTypeInfo")
        for item in items if isinstance(items, list) else ():
            if not isinstance(item, dict):
                continue
            code = item.get("code")
            if not isinstance(code, str) or code not in TYPES:
                continue
            info = item.get("indexInfo")
            value = info.get("value") if isinstance(info, dict) else None
            if type(value) is int and 0 <= value <= 5:
                row[code.lower()] = value
        if len(row) > 1:
            rows.append(row)
    return rows


class PollenCache:
    """One cache per installation, shared by all dashboard clients."""

    def __init__(self, hass: HomeAssistant, options):
        self.hass = hass
        self.options = dict(options)
        self.lock = asyncio.Lock()
        self.deadline = 0.0
        self.rows = []
        self.location = None
        self.cancel_expiry = None

    async def configure(self, options):
        async with self.lock:
            updated = dict(options)
            if updated != self.options:
                self.options = updated
                self.clear()
                # Keep the last attempt's deadline so a settings edit cannot bypass it.

    @callback
    def clear(self):
        if self.cancel_expiry is not None:
            self.cancel_expiry()
            self.cancel_expiry = None
        self.rows = []

    async def _fetch(self, location):
        latitude, longitude = location
        client = async_get_clientsession(self.hass)
        async with client.get(
            URL,
            params={
                "location.latitude": latitude,
                "location.longitude": longitude,
                "days": 5,
                "plantsDescription": "false",
            },
            headers={"X-Goog-Api-Key": self.options[CONF_API_KEY]},
            timeout=aiohttp.ClientTimeout(total=12),
            allow_redirects=False,
        ) as response:
            return await response.json() if response.status == 200 else None

    async def get(self, latitude, longitude):
        location = (round(latitude, 2), round(longitude, 2))
        async with self.lock:
            if not self.options.get(CONF_POLLEN_ENABLED, False):
                return {"days": [], "cached": False}
            now = monotonic()
            if now < self.deadline:
                # Never display one location's forecast on a card for another.
                if self.location != location:
                    return {"days": [], "cached": False, "cooldown": True}
                return {"days": self.rows, "cached": True}
            self.clear()
            self.location = location
            self.deadline = now + TTL
            try:
                self.rows = forecast_rows(await self._fetch(location))
            except (HomeAssistantError, aiohttp.ClientError, OSError, TypeError, ValueError, KeyError):
                self.rows = []
            if self.rows:
                deadline = self.deadline

                @callback
                def expire(_now):
                    if self.deadline == deadline:
                        self.rows = []
                        self.cancel_expiry = None

                self.cancel_expiry = async_call_later(
                    self.hass, max(0, deadline - monotonic()), expire
                )
            return {"days": self.rows, "cached": False}

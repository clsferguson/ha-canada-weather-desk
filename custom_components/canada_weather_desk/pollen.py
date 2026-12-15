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
DAYS = 5
TYPES = {"TREE", "GRASS", "WEED"}
URL = "https://pollen.googleapis.com/v1/forecast:lookup"


def forecast_rows(content):
    """Return only the indices the popup displays, with missing distinct from zero."""
    days = content.get("dailyInfo") if isinstance(content, dict) else None
    if not isinstance(days, list):
        return []
    rows = []
    for entry in days[:DAYS]:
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


def forecast_is_quiet(content):
    """Require a full forecast and affirmative evidence for every pollen type."""
    days = content.get("dailyInfo") if isinstance(content, dict) else None
    if not isinstance(days, list) or len(days) < DAYS:
        return False
    previous = None
    for entry in days[:DAYS]:
        if not isinstance(entry, dict) or not isinstance(entry.get("date"), dict):
            return False
        raw_date = entry["date"]
        try:
            current = date(raw_date["year"], raw_date["month"], raw_date["day"])
        except (ValueError, TypeError, KeyError):
            return False
        if previous is not None and (current - previous).days != 1:
            return False
        previous = current
        quiet = set()
        items = entry.get("pollenTypeInfo")
        for item in items if isinstance(items, list) else ():
            if not isinstance(item, dict):
                continue
            code = item.get("code")
            if not isinstance(code, str) or code not in TYPES:
                continue
            info = item.get("indexInfo")
            value = info.get("value") if isinstance(info, dict) else None
            if code in quiet or not (
                (type(value) is int and value == 0)
                or (info is None and item.get("inSeason") is False)
            ):
                return False
            quiet.add(code)
        if quiet != TYPES:
            return False
    return True


class PollenCache:
    """One cache per installation, shared by all dashboard clients."""

    def __init__(self, hass: HomeAssistant, options):
        self.hass = hass
        self.options = dict(options)
        self.lock = asyncio.Lock()
        self.deadline = 0.0
        self.rows = []
        self.status = "not_checked"
        self.quiet = False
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
        self.status = "not_checked"
        self.quiet = False

    async def _fetch(self, location):
        latitude, longitude = location
        client = async_get_clientsession(self.hass)
        async with client.get(
            URL,
            params={
                "location.latitude": latitude,
                "location.longitude": longitude,
                "days": DAYS,
                "plantsDescription": "false",
            },
            headers={"X-Goog-Api-Key": self.options[CONF_API_KEY]},
            timeout=aiohttp.ClientTimeout(total=12),
            allow_redirects=False,
        ) as response:
            if response.status == 200:
                return await response.json(), "ok"
            if response.status in (401, 403):
                return None, "access_denied"
            if response.status == 429:
                return None, "quota"
            if response.status == 400:
                # Do not return or log Google's error message or request details.
                try:
                    body = await response.json()
                    details = body.get("error", {}).get("details", [])
                    if any(isinstance(item, dict) and item.get("reason") == "API_KEY_INVALID"
                           for item in details):
                        return None, "access_denied"
                except (aiohttp.ContentTypeError, AttributeError, TypeError, ValueError):
                    pass
                return None, "request_rejected"
            return None, "upstream_error"

    def _result(self, *, cached):
        result = {"days": self.rows, "cached": cached, "status": self.status}
        if self.status in {"quiet", "no_data"}:
            result["hide_for_seconds"] = max(0, self.deadline - monotonic())
        return result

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
                return self._result(cached=True)
            self.clear()
            self.location = location
            self.deadline = now + TTL
            try:
                payload, self.status = await self._fetch(location)
                if self.status == "ok":
                    self.rows = forecast_rows(payload)
                    self.quiet = forecast_is_quiet(payload)
                    if self.quiet:
                        self.status = "quiet"
                    elif not self.rows:
                        self.status = "no_data"
            except (HomeAssistantError, aiohttp.ClientError, OSError, TypeError, ValueError, KeyError):
                self.status = "upstream_error"
            if self.rows or self.quiet:
                deadline = self.deadline

                @callback
                def expire(_now):
                    if self.deadline == deadline:
                        self.rows = []
                        self.quiet = False
                        self.cancel_expiry = None

                self.cancel_expiry = async_call_later(
                    self.hass, max(0, deadline - monotonic()), expire
                )
            return self._result(cached=False)

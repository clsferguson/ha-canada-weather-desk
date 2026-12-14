"""An opt-in, shared in-memory Google Pollen forecast for Canada Weather Desk."""
from __future__ import annotations

import asyncio
from datetime import date
from time import monotonic

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError
import homeassistant.helpers.config_validation as cv
from homeassistant.helpers.event import async_call_later

DOMAIN = "canada_weather_desk_pollen"
TTL = 80 * 60
TYPES = {"TREE", "GRASS", "WEED"}

CONFIG_SCHEMA = vol.Schema(
    {
        DOMAIN: vol.Any(
            None,
            vol.Schema({vol.Optional("rest_command", default=DOMAIN): cv.slug}),
        ),
    },
    extra=vol.ALLOW_EXTRA,
)


def _forecast(response: dict) -> list[dict]:
    """Keep only the fields the popup displays; never turn missing into zero."""
    content = response.get("content")
    if response.get("status") != 200 or not isinstance(content, dict):
        return []
    days = content.get("dailyInfo")
    if not isinstance(days, list):
        return []
    rows = []
    for entry in days[:5]:
        if not isinstance(entry, dict) or not isinstance(entry.get("date"), dict):
            continue
        raw_date = entry["date"]
        try:
            label = date(raw_date["year"], raw_date["month"], raw_date["day"]).isoformat()
        except (KeyError, TypeError, ValueError):
            continue
        row = {"date": label}
        for item in entry.get("pollenTypeInfo") or []:
            if not isinstance(item, dict) or item.get("code") not in TYPES:
                continue
            info = item.get("indexInfo")
            value = info.get("value") if isinstance(info, dict) else None
            if type(value) is int and 0 <= value <= 5:
                row[item["code"].lower()] = value
        if len(row) > 1:
            rows.append(row)
    return rows


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register one response-only action; store no data in entities or on disk."""
    action = (config.get(DOMAIN) or {}).get("rest_command", DOMAIN)
    lock = asyncio.Lock()
    deadline = 0.0
    rows: list[dict] = []

    async def get_forecast(_call: ServiceCall) -> dict:
        nonlocal deadline, rows
        async with lock:
            now = monotonic()
            if now < deadline:
                return {"days": rows, "cached": True}
            deadline = now + TTL
            rows = []
            try:
                response = await hass.services.async_call(
                    "rest_command", action, {}, blocking=True, return_response=True,
                )
                rows = _forecast(response or {})
            except (HomeAssistantError, OSError, TypeError, ValueError):
                return {"days": [], "cached": False}
            if rows:
                this_deadline = deadline

                @callback
                def expire(_now):
                    nonlocal rows
                    if deadline == this_deadline:
                        rows = []

                async_call_later(hass, max(0, deadline - monotonic()), expire)
            return {"days": rows, "cached": False}

    hass.services.async_register(
        DOMAIN, "get_forecast", get_forecast, supports_response=SupportsResponse.ONLY
    )
    return True

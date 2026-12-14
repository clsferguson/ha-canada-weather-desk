"""Register the Canada Weather Desk dashboard resource and opt-in pollen action."""

import json
from pathlib import Path
from urllib.parse import urlsplit

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.lovelace import LOVELACE_DATA
from homeassistant.const import CONF_LATITUDE, CONF_LONGITUDE
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.helpers import config_validation as cv

from .const import CONF_POLLEN_ENABLED, DOMAIN
from .pollen import PollenCache

RESOURCE = "/canada_weather_desk/ha-canada-weather-desk.js"
SERVICE = "get_pollen_forecast"
ROOT = Path(__file__).parent


async def _resource(hass: HomeAssistant, *, remove: bool = False) -> None:
    """Use the same storage collection as the dashboard resource editor."""
    lovelace = hass.data.get(LOVELACE_DATA)
    if not lovelace or lovelace.resource_mode != "storage":
        return
    resources = lovelace.resources
    await resources.async_get_info()
    matches = [item for item in resources.async_items() if urlsplit(item["url"]).path == RESOURCE]
    if remove:
        for item in matches:
            await resources.async_delete_item(item["id"])
        return

    # Read the packaged manifest off the event loop. Versioned URLs bust the browser cache.
    version = await hass.async_add_executor_job(_version)
    url = f"{RESOURCE}?v={version}"
    if not matches:
        await resources.async_create_item({"url": url, "res_type": "module"})
    elif matches[0]["url"] != url or matches[0]["type"] != "module":
        await resources.async_update_item(matches[0]["id"], {"url": url, "res_type": "module"})


def _version() -> str:
    return json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))["version"]


async def _configure_pollen(hass: HomeAssistant, entry: ConfigEntry) -> None:
    cache: PollenCache = entry.runtime_data
    await cache.configure(entry.options)
    if not entry.options.get(CONF_POLLEN_ENABLED, False):
        hass.services.async_remove(DOMAIN, SERVICE)
        return
    if not hass.services.has_service(DOMAIN, SERVICE):

        async def get_forecast(call: ServiceCall) -> dict:
            return await cache.get(call.data[CONF_LATITUDE], call.data[CONF_LONGITUDE])

        hass.services.async_register(
            DOMAIN, SERVICE, get_forecast,
            schema=vol.Schema({vol.Required(CONF_LATITUDE): cv.latitude, vol.Required(CONF_LONGITUDE): cv.longitude}),
            supports_response=SupportsResponse.ONLY,
        )


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    state = hass.data.setdefault(DOMAIN, {})
    if not state.get("static_registered"):
        await hass.http.async_register_static_paths([
            StaticPathConfig(RESOURCE, str(ROOT / "frontend" / "ha-canada-weather-desk.js"), False)
        ])
        state["static_registered"] = True
    await _resource(hass)
    entry.runtime_data = PollenCache(hass, entry.options)
    await _configure_pollen(hass, entry)
    entry.async_on_unload(entry.add_update_listener(_configure_pollen))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    hass.services.async_remove(DOMAIN, SERVICE)
    await entry.runtime_data.configure({})
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await _resource(hass, remove=True)

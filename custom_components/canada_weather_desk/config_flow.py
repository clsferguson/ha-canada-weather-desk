"""Set up the dashboard, then optionally configure Google Pollen."""

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.const import CONF_API_KEY
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import CONF_POLLEN_ENABLED, DOMAIN


class WeatherDeskConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """A single card installation per Home Assistant instance."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="already_configured")
        if user_input is not None:
            return self.async_create_entry(title="Canada Weather Desk", data={})
        return self.async_show_form(step_id="user", data_schema=vol.Schema({}))

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return PollenOptionsFlow()


class PollenOptionsFlow(config_entries.OptionsFlow):
    """Opt in to Google Pollen and keep the API key on the server."""

    async def async_step_init(self, user_input=None):
        errors = {}
        saved = self.config_entry.options
        enabled = saved.get(CONF_POLLEN_ENABLED, False)
        if user_input is not None:
            enabled = user_input[CONF_POLLEN_ENABLED]
            key = user_input.get(CONF_API_KEY, "").strip() or saved.get(CONF_API_KEY)
            if enabled and not key:
                errors[CONF_API_KEY] = "missing_key"
            else:
                data = {CONF_POLLEN_ENABLED: enabled}
                if key:
                    data[CONF_API_KEY] = key
                return self.async_create_entry(title="", data=data)
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema({
                vol.Required(CONF_POLLEN_ENABLED, default=enabled): selector.BooleanSelector(),
                vol.Optional(CONF_API_KEY): selector.TextSelector(
                    selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD),
                ),
            }),
            errors=errors,
        )

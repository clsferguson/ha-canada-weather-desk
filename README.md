# Canada Weather Desk

A Home Assistant dashboard card for Environment Canada forecasts. It combines detailed current conditions with a scrollable hourly chart, seven-day forecasts, and weather details you can open in place.

## Features

- Environment Canada current conditions, alerts, and local day and night forecast text. When coordinates are configured, the displayed current wind and gusts use Open-Meteo model data.
- An hourly temperature chart with a temperature-coloured line, precipitation amount in millimetres, precipitation chance, and modeled wind speed and direction from Open-Meteo (Environment Canada fallback). Drag on desktop, swipe on a touchscreen, or use the arrow keys.
- Expandable daily forecasts with wrapping summaries and high/low temperature ranges.
- A Windy map and optional wind rose, Horizon, radar, AQHI history, and pollen details.

## Installation

1. Set up the [Environment Canada integration](https://www.home-assistant.io/integrations/environment_canada/) and find its weather entity.
2. In Home Assistant Marketplace or HACS, add this repository as an **Integration** and download **Canada Weather Desk**.
3. Restart Home Assistant. Go to **Settings → Devices & services → Add Integration → Canada Weather Desk**. This registers the included dashboard card. Pollen is off by default.
4. Reload the dashboard and add **Canada Weather Desk**, or keep your existing card YAML.

If your Lovelace resources are managed in YAML, add this item under the existing
`lovelace.resources` list instead of relying on automatic registration:

```yaml
- url: /canada_weather_desk/ha-canada-weather-desk.js
  type: module
```

### Minimal configuration

```yaml
type: custom:canada-weather-desk
weather_entity: weather.your_city
```

### Optional settings

| Option | What it does |
| --- | --- |
| `location_label`, `timezone` | Override the weather entity display name or Home Assistant time zone. |
| `forecast_days`, `hourly_hours`, `show_chart` | Defaults are 7 days, 24 hours, and a visible temperature and precipitation chart. |
| `alerts_config_entry_id` | Enables the Environment Canada alert and hourly precipitation amount actions. Use your Environment Canada config entry ID. In Developer Tools → Template, render `{{ config_entry_id('weather.your_city') }}` to find it. |
| `lat`, `lon` | Set both in decimal degrees to enable Open-Meteo current and hourly wind data, forecast fallback, and map location. |
| `precise_wind` | Set to `true` to use Open-Meteo degree bearings for hours where Environment Canada wind speed is used as a fallback and only compass text is supplied. |
| `windy_lat`, `windy_lon`, `windy_zoom` | Override the Windy opening center and zoom. The default zoom is 15. Winds display in km/h. |
| `windrose_background`, `windrose_credit` | Optional local or HTTPS image URL and attribution for the wind rose popup. |
| `observation_time_entity`, `high_entity`, `low_entity`, `normal_high_entity`, `normal_low_entity`, `summary_entity` | Add readings from your Environment Canada sensors as available. |
| `warnings_entity`, `watches_entity`, `advisory_entity`, `statements_entity`, `alerts_url` | Add alert sensors and an optional details link. |
| `aqhi_entity`, `aqhi_label` | Show your AQHI sensor and its last 24 hours of history. |
| `co2_entity`, `pm25_entity` | Optional real sensor entities. A CO₂ entity is used as the primary series when present. PM2.5 uses the secondary axis when the chart has another series. |
| `model_pm25` | Opt in to hourly outdoor CAMS global PM2.5 estimates via Open-Meteo when no PM2.5 sensor is configured. Set `model_pm25_lat` and `model_pm25_lon` to a public sampling point such as your city centre. The card rounds these coordinates and never falls back to the Home zone for this request. |
| `sun_entity` | Sun entity for sunrise and sunset. Defaults to `sun.sun`. |
| `pollen_entity`, `pollen_detail_entities`, `pollen_url`, `pollen_link_label`, `pollen_embed` | Add your own pollen sensor, a list of detail sensors, or a forecast link. Set `pollen_embed: true` to show the linked HTTPS page in the popup, if the provider permits embedding. |
| `windrose_card`, `horizon_card`, `radar_card` | Override the Lovelace configuration for the corresponding popup card. |
| `pop_threshold` | Minimum Environment Canada precipitation chance used for the brief precipitation outlook. Defaults to 40%. |

Environment Canada and Open-Meteo amounts are identified separately from precipitation probability. With coordinates configured, Open-Meteo Best Match supplies current wind, gusts, and hourly wind at 10 m height; the chart rounds values to the nearest whole km/h. Current wind is modeled rather than measured. Missing wind data falls back to Environment Canada; source attribution is shown in the card. The same wind request also retrieves any missing precipitation amounts. Open-Meteo can additionally supply fallback forecasts and opted-in modeled PM2.5. Missing amounts are displayed as a dash. Windy loads when its popup opens. Maps use the card coordinates if set and Home Assistant's location otherwise.

Install [Wind Rose Card](https://github.com/aukedejong/lovelace-windrose-card), [Horizon Card](https://github.com/rejuvenate/lovelace-horizon-card), or [Weather Radar Card](https://github.com/jpettitt/weather-radar-card) to use their respective popups. Windy uses its embedded map. AQHI history uses Recorder data. Install [Statistics Graph Chart Card](https://github.com/cataseven/Statistics-Graph-Chart-Card) for a styled chart with a time-range picker. The built-in history graph is the fallback.

The popup layout was inspired by [sygad's Home Assistant weather dashboard](https://github.com/sygad/ha-weather-dashboard).

### Optional Google Pollen forecast

Open **Settings → Devices & services → Canada Weather Desk → Configure**.
Turn on **Enable Google Pollen**, paste your Google Pollen API key and save.
This does not require a REST command, `secrets.yaml`, or a key in your card.
Set the weather card's usual `lat` and `lon` if they are not already configured.
Pollen uses that same location rounded to two decimals, never a separate
location setting or an automatic fallback to your Home pin.

[Enable and restrict the Google Pollen API key](https://developers.google.com/maps/documentation/pollen/get-api-key)
and [set a daily forecast quota](https://developers.google.com/maps/documentation/pollen/usage-and-billing#adjust-quota)
before using it. The card does not use pollen heatmaps. See
[Google's Pollen API policies](https://developers.google.com/maps/documentation/pollen/policies).

After opting in, the existing Pollen popup shows the Google 0–5 indices for
tree, grass and weed. A dash means no value was supplied, not zero. Keep
`pollen_url` for a fallback link. To keep Google values off a particular card
without disabling them for the household, set `pollen_api: false` on that card.
To disable the provider everywhere, turn off **Enable Google Pollen** in options.

Opening the dashboard or the Pollen popup uses the same forecast lookup. The
card hides Pollen if all five forecast days show zero or out-of-season pollen
for every type, or if Google responds successfully with no usable pollen
forecast. API errors and partially available forecasts keep the tile visible
unless the full quiet-forecast rule is met. When the cached response expires,
the tile returns without a background request. All devices using the same
Home Assistant instance share one memory-only result and one request window
for 80 minutes. Cards for another location wait for that window to end
instead of showing the wrong forecast or starting another request. The
integration serializes concurrent requests, throttles failed pollen fetches,
and does not poll in the background. Nothing changes for Environment Canada,
radar, Windy or air-quality data. Restarting Home Assistant clears the cache;
the Google quota remains the hard cap.

### Releasing a new card version

Run [Publish card release](https://github.com/clsferguson/ha-canada-weather-desk/actions/workflows/release.yml) from the Actions
tab on `main`. It runs only when dispatched manually. Release tags use UTC
`YYYY.MM.NN`: the first release in December 2026 is `2026.12.00`, the next is
`2026.12.01`, and the first release of January is `2027.01.00`. The workflow
finds the next number from existing tags, checks the card's JavaScript, and
publishes `canada_weather_desk.zip`, with the integration and its
version-stamped dashboard JavaScript, as the Marketplace release asset.

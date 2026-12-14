# Canada Weather Desk

A Home Assistant dashboard card for Environment Canada forecasts. It combines detailed current conditions with a scrollable hourly chart, seven-day forecasts, and weather details you can open in place.

## Features

- Environment Canada current conditions, alerts, and local day and night forecast text.
- An hourly temperature chart with a temperature-coloured line, precipitation amount in millimetres, precipitation chance, and wind speed and direction. Drag on desktop, swipe on a touchscreen, or use the arrow keys.
- Expandable daily forecasts with wrapping summaries and high/low temperature ranges.
- A Windy map and optional wind rose, Horizon, radar, AQHI history, and pollen details.

## Installation

1. Set up the [Environment Canada integration](https://www.home-assistant.io/integrations/environment_canada/) in Home Assistant and find its weather entity.
2. In Home Assistant Marketplace, use **Add from link** and enter `https://github.com/clsferguson/ha-canada-weather-desk`. In HACS, add that URL under **Custom repositories** and choose **Dashboard**.
3. Download **Canada Weather Desk**. Reload the dashboard to load its JavaScript resource.
4. Add **Canada Weather Desk** to your dashboard and select your weather entity. You can also add the card using YAML.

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
| `lat`, `lon` | Set both in decimal degrees to enable the Open-Meteo fallback and set the map location. |
| `precise_wind` | Set to `true` with coordinates to use Open-Meteo degree bearings where Environment Canada supplies only compass text. Environment Canada still supplies the hourly wind speeds. |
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

Environment Canada and Open-Meteo amounts are identified separately from precipitation probability. Open-Meteo is queried from the browser only if the card has coordinates and needs fallback forecast, amounts, opted-in degree bearings, or opted-in modeled PM2.5. Missing amounts are displayed as a dash. Windy loads when its popup opens. Maps use the card coordinates if set and Home Assistant's location otherwise.

Install [Wind Rose Card](https://github.com/aukedejong/lovelace-windrose-card), [Horizon Card](https://github.com/rejuvenate/lovelace-horizon-card), or [Weather Radar Card](https://github.com/jpettitt/weather-radar-card) to use their respective popups. Windy uses its embedded map. AQHI history uses Recorder data. Install [Statistics Graph Chart Card](https://github.com/cataseven/Statistics-Graph-Chart-Card) for a styled chart with a time-range picker. The built-in history graph is the fallback.

The popup layout was inspired by [sygad's Home Assistant weather dashboard](https://github.com/sygad/ha-weather-dashboard).

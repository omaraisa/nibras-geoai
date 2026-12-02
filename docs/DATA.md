# Nibras demo data: USGS earthquakes

## Chosen source

- **Source:** [USGS Earthquake Catalog — FDSN Event Web Service](https://earthquake.usgs.gov/fdsnws/event/1/), `format=geojson`.
- **Why:** Free, reputable, stable event IDs, documented fields, global coverage including Saudi Arabia and surrounding regions.
- **Terms/attribution:** USGS information is generally in the public domain; credit the **U.S. Geological Survey**. See the [USGS copyrights and credits policy](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits). This demo is not affiliated with or approved by USGS.
- **Update frequency:** The FDSN catalog is updated as events are added/reviewed; related real-time GeoJSON feeds are updated every minute. This app uses a **static snapshot**, not a live feed.
- **Coordinate system:** GeoJSON coordinates are WGS 84 longitude/latitude (RFC 7946). The third source coordinate is **depth in kilometres**; the published layer stores depth in a separate `depth_km` field and a 2D WGS 84 point geometry.

## Verified request and scope

Prepared by `npm run data:prepare`, which calls:

```
https://earthquake.usgs.gov/fdsnws/event/1/query
  ?format=geojson
  &starttime=2025-12-01
  &endtime=2026-12-01
  &minlatitude=12&maxlatitude=32
  &minlongitude=34&maxlongitude=56
  &eventtype=earthquake
  &orderby=time
  &limit=20000
```

- **Date range:** 2025-12-01 to 2026-12-01 UTC (inclusive of start, exclusive of end).
- **Geographic filter:** rectangle 12°–32° N, 34°–56° E. This covers Saudi Arabia and nearby areas; it is not a political boundary.
- **Event type:** `earthquake` only. Quarry blasts, explosions, and other catalog event types are excluded.
- **Snapshot:** USGS metadata generation time is recorded in `data/source-metadata.json`.
- **Record count in the prepared snapshot:** 161 (verify with `npm run arcgis:verify` after publishing).

## Published field mapping

| Layer field | Source / derivation | Notes |
| --- | --- | --- |
| `event_id` | GeoJSON `id` | Stable source event identifier, unchanged (string). |
| `event_time` | `properties.time` | Source epoch milliseconds formatted as ISO 8601 UTC. |
| `magnitude` | `properties.mag` | Preferred reported magnitude, unchanged. May be null. |
| `magnitude_type` | `properties.magType` | Source scale/type (e.g. `mb`, `Mw`), unchanged. May be null. |
| `depth_km` | `geometry.coordinates[2]` | Source depth in km, unchanged. May be null. |
| `place` | `properties.place` | Source location description, unchanged. May be null. |
| `latitude`, `longitude` | `geometry.coordinates[1]`, `[0]` | WGS 84, unchanged. |
| `region_name` | **Derived, not official** | If `within_ksa=1`, the name of the nearest of 13 administrative-centre coordinates (Riyadh, Makkah, Al Madinah, Ash Sharqiyah, Asir, Tabuk, Hail, Northern Borders, Jazan, Al Qassim, Al Baha, Al Jouf, Najran). Otherwise `Outside Saudi Arabia`. This is a convenience grouping, **not** an official administrative assignment. |
| `within_ksa` | **Derived** | `1` if the point falls inside the Natural Earth 1:10m Saudi Arabia country polygon, otherwise `0`. Approximate; not a legal boundary determination. |
| `source_url` | `properties.url` | USGS event page, unchanged. May be null. |

The Natural Earth boundary comes from [naturalearthdata.com](https://www.naturalearthdata.com/about/terms-of-use/) (public domain). A local copy of the extracted Saudi Arabia polygon is in `data/ksa-boundary.geojson`.

## Missing values, exclusions, limitations

- Source `mag`, `magType`, depth, place, and URL values are preserved exactly; missing values become `null` (empty in CSV).
- Numeric charts exclude null magnitudes/depths and say so in the chart note.
- USGS catalog completeness varies by location, magnitude, and review status; small events may be missing.
- Magnitude scales differ by event; compare values with care.
- The nearest-centre region grouping and Natural Earth boundary are approximate. Region charts are labelled as approximate.
- The snapshot does not update automatically. Re-run `npm run data:prepare` and republish deliberately; this demo does not overwrite an existing service automatically.
- **This is a demonstration, not an official Saudi government monitoring system, regulatory product, or early-warning service.**

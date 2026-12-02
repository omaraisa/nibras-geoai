# ArcGIS environment and publishing

## Inspected environment

The configured local ArcGIS Enterprise environment was inspected read-only:

| Item | Value |
| --- | --- |
| Portal | `https://ENG-PC:7443/arcgis/` |
| Server | `https://ENG-PC:6443/arcgis` |
| Server version | 11.5 |
| Portal sharing | public, all SSL |
| Existing server services at inspection | none in the root folder (`Utilities` folder present, untouched) |
| TLS | self-signed local certificate; scripts require `ARCGIS_TLS_REJECT_UNAUTHORIZED=false` for local use |

Read-only probes used:

- `GET /arcgis/sharing/rest/info`
- `GET /arcgis/sharing/rest/portals/self`
- `GET /arcgis/rest/info`
- `GET /arcgis/rest/services`

Administration endpoints returned `Token Required`/`Unauthorized`, confirming that a credentialed, authorized account is required before any change.

## Intended change

`npm run arcgis:publish` creates exactly one **new** hosted point feature service named `Nibras_Saudi_Seismic_Watch` in a new/reused folder `NibrasDemo`, using `data/earthquakes.csv`. It:

1. Verifies a token can be generated from env-supplied credentials and that the user is an admin/publisher.
2. Searches for an existing item with that name and **aborts if one exists** — no overwrite, delete, or edit of existing items.
3. Uploads a new source CSV item, publishes it as a hosted feature layer with the documented fields, waits for the publish job, and shares the new service item with everyone.
4. Writes non-sensitive service details to `data/published-service.json`.

`npm run arcgis:inspect` is read-only and can be run first.

## Credentials (never in the repository)

Set these in `.env.local` (gitignored) or the process environment:

```
ARCGIS_USERNAME=...
ARCGIS_PASSWORD=...
# or ARCGIS_TOKEN=<short-lived portal token>
ARCGIS_TLS_REJECT_UNAUTHORIZED=false
NEXT_PUBLIC_PORTAL_URL=https://ENG-PC:7443/arcgis
NEXT_PUBLIC_ARCGIS_SERVICES_URL=https://ENG-PC:6443/arcgis/rest/services
NEXT_PUBLIC_ARCGIS_SERVICE_NAME=Nibras_Saudi_Seismic_Watch
ARCGIS_PUBLISH_FOLDER=NibrasDemo
ARCGIS_SHARING_LEVEL=everyone
```

Credentials/tokens are only read by server-side Node code. The Next.js browser bundle never receives them. Query URLs printed by verification scripts never include a token.

## How the app accesses the layer

The map uses an Esri `GeoJSONLayer` whose URL is the same-origin server route `/api/layer/geojson`. That route queries the ArcGIS feature service server-side (using a portal token only if the service is not publicly readable) and returns plain GeoJSON. This keeps tokens out of the browser and avoids browser certificate issues with the local self-signed portal. Chat data answers and charts use `/api/query`, which applies the same validated filters and queries the same layer.

Expected default layer URL:

```
https://ENG-PC:6443/arcgis/rest/services/Nibras_Saudi_Seismic_Watch/FeatureServer/0
```

Override with `NEXT_PUBLIC_EARTHQUAKE_LAYER_URL` if publishing returns a different URL. Restart Next.js after changing public env vars.

## Manual steps if automation is blocked

If credentials/authorization are unavailable:

1. Sign in to `https://ENG-PC:7443/arcgis/` with an authorized publisher/admin account.
2. Download `data/earthquakes.csv` from this repository.
3. In **My Content → New Item → Your computer**, upload the CSV as type `CSV`.
4. Publish it as a hosted feature layer named `Nibras_Saudi_Seismic_Watch` in folder `NibrasDemo`, choosing coordinate fields `longitude` and `longitude`… **correction:** `longitude` = longitude, `latitude` = latitude, WGS 84, and ensure `event_time` is a date field.
5. Share the new service item with **Everyone**.
6. Set `NEXT_PUBLIC_EARTHQUAKE_LAYER_URL` in `.env.local` to the resulting `FeatureServer/0` URL and restart the app.
7. Run `npm run arcgis:verify` to confirm record count, required fields, and a magnitude aggregate.

/**
 * Publishes ONE new hosted feature service for the Nibras demo.
 * Refuses to overwrite or modify any existing item/service.
 */
import "../src/lib/server/env";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  addCsvItem,
  ensureFolder,
  portalSelf,
  publishItem,
  searchMyItems,
  shareItemPublic,
  waitForPublish,
} from "../src/lib/server/admin";

const SERVICE_NAME = process.env.NEXT_PUBLIC_ARCGIS_SERVICE_NAME ?? "Nibras_Saudi_Seismic_Watch";
const FOLDER = process.env.ARCGIS_PUBLISH_FOLDER ?? "NibrasDemo";
const SHARING_LEVEL = process.env.ARCGIS_SHARING_LEVEL ?? "everyone";

const FIELDS = [
  { name: "event_id", type: "esriFieldTypeString", alias: "Event ID", length: 64 },
  { name: "event_time", type: "esriFieldTypeDate", alias: "Event time (UTC)", length: 8 },
  { name: "magnitude", type: "esriFieldTypeDouble", alias: "Magnitude" },
  { name: "magnitude_type", type: "esriFieldTypeString", alias: "Magnitude type", length: 16 },
  { name: "depth_km", type: "esriFieldTypeDouble", alias: "Depth (km)" },
  { name: "place", type: "esriFieldTypeString", alias: "Reported location", length: 256 },
  { name: "latitude", type: "esriFieldTypeDouble", alias: "Latitude" },
  { name: "longitude", type: "esriFieldTypeDouble", alias: "Longitude" },
  { name: "region_name", type: "esriFieldTypeString", alias: "Nearest region (approx.)", length: 64 },
  { name: "within_ksa", type: "esriFieldTypeInteger", alias: "Within Saudi Arabia (1/0)" },
  { name: "source_url", type: "esriFieldTypeString", alias: "USGS event URL", length: 256 },
].map((field) => ({ ...field, nullable: true, editable: false }));

const publishParameters = {
  type: "csv",
  name: SERVICE_NAME,
  description: "Nibras demo: USGS earthquake snapshot for Saudi Arabia and nearby areas. Not an official monitoring service.",
  copyrightText: "USGS Earthquake Catalog (public domain, credit USGS); Natural Earth boundary (public domain).",
  locationType: "coordinates",
  latitudeFieldName: "latitude",
  longitudeFieldName: "longitude",
  coordinateFieldType: "LatitudeAndLongitude",
  sourceSR: { wkid: 4326, latestWkid: 4326 },
  targetSR: { wkid: 4326, latestWkid: 4326 },
  dateFieldsTimeReference: { timeZone: "UTC" },
  maxRecordCount: 2000,
  hasStaticData: true,
  layerInfo: {
    name: "USGS Earthquakes",
    type: "Feature Layer",
    displayField: "place",
    description: "Published USGS-derived earthquake points with documented derived fields.",
    copyrightText: "USGS Earthquake Catalog",
    geometryType: "esriGeometryPoint",
    objectIdField: "FID",
    capabilities: "Query",
    hasStaticData: true,
    maxRecordCount: 2000,
    fields: FIELDS,
    drawingInfo: {
      renderer: {
        type: "simple",
        symbol: {
          type: "esriSMS",
          style: "esriSMSCircle",
          color: [224, 96, 62, 220],
          size: 8,
          outline: { color: [255, 255, 255, 230], width: 1 },
        },
      },
    },
  },
};

async function main() {
  const self = await portalSelf();
  const role = String(self.user?.role ?? "").toLowerCase();
  if (!/admin|publisher/.test(role) && self.user?.canCreateHostedLayers !== true) {
    throw new Error(`Authenticated user role '${role || "unknown"}' is not authorized to publish hosted layers.`);
  }

  const existing = await searchMyItems(`title:"${SERVICE_NAME}"`);
  if (existing.length > 0) {
    throw new Error(
      `An item named '${SERVICE_NAME}' already exists (${existing[0].id}). Refusing to overwrite. Choose a new ARCGIS_SERVICE_NAME.`,
    );
  }

  const csv = await readFile(path.join(process.cwd(), "data", "earthquakes.csv"), "utf8");
  const folderId = await ensureFolder(FOLDER);
  const itemId = await addCsvItem({
    csv,
    title: `${SERVICE_NAME} (source CSV)`,
    folderId,
    description: "Source CSV for the Nibras demo layer. Do not edit or republish without re-running data preparation.",
    tags: "nibras,demo,usgs,earthquake,saudi-arabia",
  });
  console.log(`Uploaded source CSV item ${itemId}. Publishing (no existing item was modified)…`);

  const published = await publishItem({ itemId, folderId, publishParameters });
  await waitForPublish(folderId, published.jobId);

  if (SHARING_LEVEL === "everyone") {
    await shareItemPublic(published.serviceItemId);
  }

  const details = {
    serviceName: SERVICE_NAME,
    itemId: published.serviceItemId,
    serviceUrl: published.serviceUrl,
    layerUrl: `${published.serviceUrl.replace(/\/$/, "")}/0`,
    folder: FOLDER,
    sharing: SHARING_LEVEL,
    sourceCsvItemId: itemId,
    publishedAtUtc: new Date().toISOString(),
  };
  await writeFile(
    path.join(process.cwd(), "data", "published-service.json"),
    `${JSON.stringify(details, null, 2)}\n`,
    "utf8",
  );
  console.log(JSON.stringify(details, null, 2));
  console.log("Set NEXT_PUBLIC_EARTHQUAKE_LAYER_URL in .env.local to layerUrl if it differs from the default, then restart Next.js.");
}

main().catch((error) => {
  console.error(`Publishing failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});

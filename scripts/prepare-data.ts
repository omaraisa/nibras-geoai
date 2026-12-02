/**
 * Prepares the single published point layer for the Nibras demo.
 *
 * Source: USGS Earthquake Catalog FDSN Event Web Service (GeoJSON).
 * Boundary: Natural Earth 1:10m admin-0 country polygon for Saudi Arabia (public domain).
 * Region grouping: nearest of the 13 Saudi administrative-centre coordinates. This is a
 * documented convenience grouping, NOT an official administrative boundary assignment.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { config as loadDotenv } from "dotenv";

loadDotenv({ path: ".env.local" });
loadDotenv({ path: ".env" });

const START = process.env.DEMO_START_DATE ?? "2025-12-01";
const END = process.env.DEMO_END_DATE ?? "2026-12-01";
// minLat, minLon, maxLat, maxLon -- a rectangle covering KSA and nearby areas.
const BBOX = (process.env.DEMO_BBOX ?? "12,34,32,56").split(",").map(Number);
const [MIN_LAT, MIN_LON, MAX_LAT, MAX_LON] = BBOX;
const USGS_QUERY = "https://earthquake.usgs.gov/fdsnws/event/1/query";
const NE_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson";

type Position = [number, number];

type QuakeProperties = {
  event_id: string;
  event_time: string;
  magnitude: number | null;
  magnitude_type: string | null;
  depth_km: number | null;
  place: string | null;
  latitude: number;
  longitude: number;
  region_name: string;
  within_ksa: 0 | 1;
  source_url: string | null;
};

type PreparedFeature = {
  type: "Feature";
  geometry: { type: "Point"; coordinates: Position };
  properties: QuakeProperties;
};

const REGION_CENTRES: Array<{ name: string; lat: number; lon: number }> = [
  { name: "Riyadh", lat: 24.7136, lon: 46.6753 },
  { name: "Makkah", lat: 21.4858, lon: 39.1925 },
  { name: "Al Madinah", lat: 24.4709, lon: 39.6111 },
  { name: "Ash Sharqiyah", lat: 26.4207, lon: 50.0888 },
  { name: "Asir", lat: 18.2164, lon: 42.5053 },
  { name: "Tabuk", lat: 28.3838, lon: 36.2754 },
  { name: "Hail", lat: 27.5219, lon: 41.6906 },
  { name: "Northern Borders", lat: 30.9852, lon: 41.0041 },
  { name: "Jazan", lat: 16.8745, lon: 42.5586 },
  { name: "Al Qassim", lat: 26.3258, lon: 43.975 },
  { name: "Al Baha", lat: 20.0, lon: 41.46 },
  { name: "Al Jouf", lat: 29.78, lon: 39.87 },
  { name: "Najran", lat: 17.4928, lon: 44.1167 },
];

function assertBbox(): void {
  if (
    BBOX.length !== 4 ||
    BBOX.some((n) => !Number.isFinite(n)) ||
    !(MIN_LAT >= -90 && MAX_LAT <= 90 && MIN_LAT < MAX_LAT) ||
    !(MIN_LON >= -180 && MAX_LON <= 180 && MIN_LON < MAX_LON)
  ) {
    throw new Error("DEMO_BBOX must be minLat,minLon,maxLat,maxLon with valid values.");
  }
}

function ringContains(point: Position, ring: Position[]): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function polygonContains(point: Position, rings: Position[][]): boolean {
  if (rings.length === 0 || !ringContains(point, rings[0])) return false;
  return !rings.slice(1).some((hole) => ringContains(point, hole));
}

function multiPolygonContains(point: Position, geometry: any): boolean {
  const polygons: Position[][][] =
    geometry.type === "Polygon"
      ? [geometry.coordinates as Position[][]]
      : (geometry.coordinates as Position[][][]);
  return polygons.some((rings) => polygonContains(point, rings));
}

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(h));
}

function nearestRegion(lat: number, lon: number): string {
  return REGION_CENTRES.reduce((best, candidate) => {
    const d = distanceKm(lat, lon, candidate.lat, candidate.lon);
    return d < best.distance ? { name: candidate.name, distance: d } : best;
  }, { name: REGION_CENTRES[0].name, distance: Number.POSITIVE_INFINITY }).name;
}

function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { "User-Agent": "nibras-demo-data-prep/1.0" } });
  if (!res.ok) throw new Error(`Fetch failed (${res.status}) for ${new URL(url).pathname}`);
  return (await res.json()) as T;
}

async function main(): Promise<void> {
  assertBbox();
  await mkdir(path.join(process.cwd(), "data"), { recursive: true });

  const params = new URLSearchParams({
    format: "geojson",
    starttime: START,
    endtime: END,
    minlatitude: String(MIN_LAT),
    maxlatitude: String(MAX_LAT),
    minlongitude: String(MIN_LON),
    maxlongitude: String(MAX_LON),
    eventtype: "earthquake",
    orderby: "time",
    limit: "20000",
  });
  const sourceUrl = `${USGS_QUERY}?${params.toString()}`;
  const raw = await fetchJson<any>(sourceUrl);
  const countries = await fetchJson<any>(NE_URL);
  const saudi = countries.features.find(
    (f: any) => f.properties?.ADM0_A3 === "SAU" || f.properties?.ADMIN === "Saudi Arabia",
  );
  if (!saudi) throw new Error("Saudi Arabia boundary not found in Natural Earth data.");

  const boundary = {
    type: "FeatureCollection",
    name: "Natural Earth admin-0 Saudi Arabia boundary (public domain)",
    features: [
      {
        type: "Feature",
        properties: { ADM0_A3: "SAU", ADMIN: "Saudi Arabia", source: NE_URL },
        geometry: saudi.geometry,
      },
    ],
  };
  await writeFile(
    path.join(process.cwd(), "data", "ksa-boundary.geojson"),
    `${JSON.stringify(boundary)}\n`,
    "utf8",
  );

  const features: PreparedFeature[] = raw.features.map((feature: any) => {
    const [lon, lat, depth] = feature.geometry.coordinates as [number, number, number | null];
    const withinKsa = multiPolygonContains([lon, lat], saudi.geometry);
    const nearest = nearestRegion(lat, lon);
    const props: QuakeProperties = {
      event_id: String(feature.id),
      event_time: new Date(feature.properties.time).toISOString(),
      magnitude: feature.properties.mag ?? null,
      magnitude_type: feature.properties.magType ?? null,
      depth_km: depth ?? null,
      place: feature.properties.place ?? null,
      latitude: lat,
      longitude: lon,
      region_name: withinKsa ? nearest : "Outside Saudi Arabia",
      within_ksa: withinKsa ? 1 : 0,
      source_url: feature.properties.url ?? null,
    };
    return {
      type: "Feature",
      geometry: { type: "Point", coordinates: [lon, lat] },
      properties: props,
    };
  });

  const geojson = { type: "FeatureCollection", features };
  await writeFile(
    path.join(process.cwd(), "data", "earthquakes.geojson"),
    `${JSON.stringify(geojson)}\n`,
    "utf8",
  );

  const columns: Array<keyof QuakeProperties> = [
    "event_id",
    "event_time",
    "magnitude",
    "magnitude_type",
    "depth_km",
    "place",
    "latitude",
    "longitude",
    "region_name",
    "within_ksa",
    "source_url",
  ];
  const csv = [
    columns.join(","),
    ...features.map((f) => columns.map((c) => csvCell(f.properties[c])).join(",")),
  ].join("\r\n");
  await writeFile(path.join(process.cwd(), "data", "earthquakes.csv"), `${csv}\r\n`, "utf8");

  const metadata = {
    layerName: "Nibras Saudi Seismic Watch - USGS Earthquakes",
    source: {
      name: "USGS Earthquake Catalog (FDSN Event Web Service)",
      queryUrl: sourceUrl,
      terms:
        "USGS products are generally in the public domain; credit the U.S. Geological Survey. See https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits.",
      catalogDocumentation: "https://earthquake.usgs.gov/fdsnws/event/1/",
      updateFrequency:
        "The FDSN catalog is updated as events are added/reviewed; related real-time GeoJSON feeds are updated every minute. This demo uses a static snapshot, not a live feed.",
      coordinateSystem: "WGS 84 lon/lat (GeoJSON RFC 7946); depth in kilometres",
      coverage: "Global catalog; this demo filters to the rectangle below",
    },
    snapshot: {
      generatedAtUtc: new Date(raw.metadata.generated).toISOString(),
      preparedAtUtc: new Date().toISOString(),
      recordCount: features.length,
      dateRangeUtc: { start: START, end: END },
      boundingBox: {
        minLatitude: MIN_LAT,
        minLongitude: MIN_LON,
        maxLatitude: MAX_LAT,
        maxLongitude: MAX_LON,
      },
      withinKsaCount: features.filter((f) => f.properties.within_ksa === 1).length,
    },
    fields: {
      event_id: "Source event id, unchanged (string).",
      event_time: "Source origin time converted to ISO 8601 UTC.",
      magnitude: "Preferred reported magnitude, unchanged; null when the source omits it.",
      magnitude_type: "Source magnitude scale/type, unchanged; null when omitted.",
      depth_km: "Source depth in kilometres, unchanged; null when omitted.",
      place: "Source-provided location description, unchanged; null when omitted.",
      latitude: "Source WGS84 latitude, unchanged.",
      longitude: "Source WGS84 longitude, unchanged.",
      region_name:
        "DERIVED, NOT OFFICIAL: for points inside KSA, the name of the nearest of 13 administrative-centre coordinates; for points outside, 'Outside Saudi Arabia'. Not an official boundary assignment.",
      within_ksa:
        "DERIVED: 1 if the point falls inside the Natural Earth 1:10m Saudi Arabia polygon, otherwise 0. Approximate; not a legal boundary determination.",
      source_url: "USGS event page URL, unchanged; null when omitted.",
    },
    exclusions: [
      "Only events with type=earthquake are included (quarry blasts and other event types are excluded).",
      "Events outside the documented date range and bounding rectangle are excluded.",
      "No records are fabricated, and no source values are altered except ISO 8601 UTC formatting of event_time.",
    ],
    limitations: [
      "The layer is a point-in-time snapshot and does not update automatically.",
      "USGS catalog completeness varies by location, magnitude, and review status; small events may be missing.",
      "Magnitude scales differ by event; compare magnitude values with care.",
      "Natural Earth boundary and nearest-centre grouping are approximate and not official Saudi administrative data.",
      "This demo is not an official Saudi monitoring system or an early-warning service.",
    ],
    boundary: {
      source: NE_URL,
      license: "Natural Earth data are public domain (https://www.naturalearthdata.com/about/terms-of-use/).",
      localFile: "data/ksa-boundary.geojson",
    },
  };
  await writeFile(
    path.join(process.cwd(), "data", "source-metadata.json"),
    `${JSON.stringify(metadata, null, 2)}\n`,
    "utf8",
  );

  console.log(
    JSON.stringify(
      {
        records: features.length,
        withinKsa: metadata.snapshot.withinKsaCount,
        dateRange: metadata.snapshot.dateRangeUtc,
        sourceGeneratedAtUtc: metadata.snapshot.generatedAtUtc,
        outputs: ["data/earthquakes.geojson", "data/earthquakes.csv", "data/source-metadata.json", "data/ksa-boundary.geojson"],
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(`Data preparation failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});

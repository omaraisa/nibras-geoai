/** Read-only verification for the configured Saudi districts layer. Prints no secrets. */
import "../src/lib/server/env";
import { arcgisFetch, layerQueryUrl, queryDistricts } from "../src/lib/server/arcgis";
import { DEFAULT_FILTERS } from "../src/lib/filters";
import { getLayerUrl } from "../src/lib/config";

async function main() {
  const result = await queryDistricts(DEFAULT_FILTERS);
  const riyadh = await queryDistricts({ ...DEFAULT_FILTERS, regionName: "Mintaqat al-Riyad" });
  const meta = await arcgisFetch(getLayerUrl(), {});
  const fieldNames = (meta.fields ?? []).map((f: any) => f.name);
  const required = ["a09_name", "a08_name", "a01_name", "populati_1", "area_sqkm", "investment_score", "service_level", "district_class"];
  const missing = required.filter((n) => !fieldNames.includes(n));
  const report = {
    layerUrl: getLayerUrl(),
    directQueryUrlWithoutToken: layerQueryUrl(result.where),
    totalDistricts: result.count,
    riyadhDistricts: riyadh.count,
    missingFields: missing,
  };
  console.log(JSON.stringify(report, null, 2));
  if (result.count <= 0 || riyadh.count <= 0 || missing.length > 0) {
    console.error("Verification FAILED.");
    process.exit(1);
  }
  console.log("Verification PASSED.");
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });

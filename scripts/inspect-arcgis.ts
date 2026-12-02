/** Read-only inspection of ArcGIS environment. Prints no credentials/tokens. */
import "../src/lib/server/env";
import { arcgisFetch, checkLayer } from "../src/lib/server/arcgis";
import { portalSelf } from "../src/lib/server/admin";

const PORTAL = (process.env.NEXT_PUBLIC_PORTAL_URL ?? "https://ENG-PC:7443/arcgis").replace(/\/$/, "");
const SERVER = (process.env.NEXT_PUBLIC_ARCGIS_SERVICES_URL ?? "https://ENG-PC:6443/arcgis/rest/services").replace(/\/$/, "");

async function main() {
  console.log(`Portal: ${PORTAL}`);
  console.log(`Server: ${SERVER}`);
  const self = await portalSelf();
  console.log(JSON.stringify({ authenticated: true, username: self?.user?.username, role: self?.user?.role, version: self?.currentVersion }, null, 2));
  const services = await arcgisFetch(SERVER, {});
  console.log(JSON.stringify({ rootServices: (services.services ?? []).map((s: any) => s.name), folders: services.folders }, null, 2));
  try {
    const published = await checkLayer();
    console.log(`Layer queryable: ${published.url} (${published.count} records)`);
  } catch (error) {
    console.log(`Layer not queryable: ${error instanceof Error ? error.message : String(error)}`);
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });

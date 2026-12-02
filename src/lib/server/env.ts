import { config } from "dotenv";
import path from "node:path";

// Next.js loads these files itself; this makes standalone tsx scripts behave the same way.
config({ path: path.join(process.cwd(), ".env.local"), quiet: true });
config({ path: path.join(process.cwd(), ".env"), quiet: true });

if (process.env.ARCGIS_TLS_REJECT_UNAUTHORIZED === "false") {
  // Local ArcGIS Enterprise demo with a self-signed certificate only.
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

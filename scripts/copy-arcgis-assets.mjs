import { cp, mkdir, access } from "node:fs/promises";
import path from "node:path";

const source = path.join(process.cwd(), "node_modules", "@arcgis", "core", "assets");
const destination = path.join(process.cwd(), "public", "arcgis-assets");

try {
  await access(source);
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(source, destination, { recursive: true, force: true });
  console.log(`Copied ArcGIS JS API assets to ${path.relative(process.cwd(), destination)}`);
} catch (error) {
  console.error(`Could not copy ArcGIS assets: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

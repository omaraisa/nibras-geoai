import "./env";
import { arcgisFetch, getPortalToken } from "./arcgis";

const PORTAL = (process.env.NEXT_PUBLIC_PORTAL_URL ?? "https://ENG-PC:7443/arcgis").replace(/\/$/, "");

export async function portalSelf(): Promise<any> {
  await getPortalToken();
  return arcgisFetch(`${PORTAL}/sharing/rest/portals/self`, {}, { auth: "required" });
}

export async function searchMyItems(query: string): Promise<any[]> {
  const self = await portalSelf();
  const username = self?.user?.username;
  if (!username) throw new Error("Could not determine the authenticated portal user.");
  const json = await arcgisFetch(
    `${PORTAL}/sharing/rest/search`,
    { q: `${query} AND owner:${username}`, num: 100 },
    { auth: "required" },
  );
  return json.results ?? [];
}

export async function ensureFolder(folderName: string): Promise<string | null> {
  const normalized = folderName.trim();
  if (!normalized || normalized === "/" || normalized.toLowerCase() === "__root__" || normalized.toLowerCase() === "root") {
    return null;
  }
  const self = await portalSelf();
  const username = self.user.username as string;
  const existing = (self.user.folders ?? []) as Array<{ id: string; title: string }>;
  const match = existing.find((folder) => folder.title === folderName);
  if (match) return match.id;

  const created = await arcgisFetch(
    `${PORTAL}/sharing/rest/content/users/${encodeURIComponent(username)}/createFolder`,
    { name: folderName },
    { auth: "required", method: "POST" },
  );
  if (!created.success) throw new Error("Could not create the demo folder.");
  return created.folder?.id ?? null;
}

export async function addCsvItem(options: {
  csv: string;
  title: string;
  folderId: string | null;
  description: string;
  tags: string;
}): Promise<string> {
  const self = await portalSelf();
  const username = self.user.username as string;
  const folderPath = options.folderId ? `/${options.folderId}` : "";
  const form = new FormData();
  form.set("token", await getPortalToken());
  form.set("type", "CSV");
  form.set("title", options.title);
  form.set("description", options.description);
  form.set("tags", options.tags);
  form.set("overwrite", "false");
  form.set("f", "json");
  form.set(
    "file",
    new Blob([options.csv], { type: "text/csv;charset=utf-8" }),
    "earthquakes.csv",
  );

  const response = await fetch(
    `${PORTAL}/sharing/rest/content/users/${encodeURIComponent(username)}${folderPath}/addItem`,
    { method: "POST", body: form, cache: "no-store" },
  );
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.error || !json.success || !json.id) {
    throw new Error(`CSV item upload failed: ${json?.error?.message ?? `HTTP ${response.status}`}`);
  }
  return json.id as string;
}

export async function publishItem(options: {
  itemId: string;
  folderId: string | null;
  publishParameters: Record<string, unknown>;
}): Promise<{ serviceItemId: string; serviceUrl: string; jobId: string }> {
  const self = await portalSelf();
  const username = self.user.username as string;
  const folderPath = options.folderId ? `/${encodeURIComponent(options.folderId)}` : "";
  const json = await arcgisFetch(
    `${PORTAL}/sharing/rest/content/users/${encodeURIComponent(username)}${folderPath}/publish`,
    {
      itemId: options.itemId,
      fileType: "csv",
      publishParameters: JSON.stringify(options.publishParameters),
      buildInitialCache: false,
      f: "json",
    },
    { auth: "required", method: "POST" },
  );
  const service = Array.isArray(json.services) ? json.services[0] : json;
  if (!service?.serviceItemId || !service?.serviceurl || !service?.jobId) {
    throw new Error("Publishing did not return a service item id, URL, and job id.");
  }
  return {
    serviceItemId: service.serviceItemId as string,
    serviceUrl: service.serviceurl as string,
    jobId: service.jobId as string,
  };
}

export async function waitForPublish(folderId: string | null, jobId: string): Promise<void> {
  const self = await portalSelf();
  const username = self.user.username as string;
  const folderPath = folderId ? `/${encodeURIComponent(folderId)}` : "";
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const json = await arcgisFetch(
      `${PORTAL}/sharing/rest/content/users/${encodeURIComponent(username)}${folderPath}/status`,
      { jobId, jobType: "publish", f: "json" },
      { auth: "required" },
    );
    if (json.status === "completed") return;
    if (json.status === "failed") {
      throw new Error(`Publishing job failed: ${json.message ?? "no detail provided"}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("Publishing job did not complete within 120 seconds.");
}

export async function shareItemPublic(itemId: string): Promise<void> {
  const json = await arcgisFetch(
    `${PORTAL}/sharing/rest/content/items/${itemId}/share`,
    { everyone: true, org: true, groups: "", f: "json" },
    { auth: "required", method: "POST" },
  );
  if (!json.success) throw new Error("Could not share the new service item publicly.");
}

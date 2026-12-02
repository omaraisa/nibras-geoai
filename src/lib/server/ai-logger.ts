import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

const LOG_DIR = path.join(process.cwd(), "logs");
const LOG_FILE = path.join(LOG_DIR, "ai-interactions.jsonl");

function redactSecrets(value: unknown): unknown {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return value;
  if (typeof value === "string") return value.split(key).join("[redacted]");
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redactSecrets(v)]));
  }
  return value;
}

export async function logAiEvent(event: string, data: Record<string, unknown>): Promise<void> {
  const entry = {
    timestamp: new Date().toISOString(),
    event,
    ...(redactSecrets(data) as Record<string, unknown>),
  };

  if (data.error) {
    console.error(`[AI:${event}]`, JSON.stringify(entry));
  } else {
    console.info(`[AI:${event}]`, JSON.stringify(entry));
  }

  try {
    await mkdir(LOG_DIR, { recursive: true });
    await appendFile(LOG_FILE, `${JSON.stringify(entry)}\n`, "utf8");
  } catch {
    // Logging must never break chat handling.
  }
}

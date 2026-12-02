import { NextResponse } from "next/server";
import { z } from "zod";
import { handleChat } from "@/lib/chat";
import { partialLayerFilterSchema } from "@/lib/filters";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  filters: partialLayerFilterSchema.default({}),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid chat request.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const result = await handleChat(parsed.data.message, parsed.data.filters);
  return NextResponse.json(result, { status: 200 });
}

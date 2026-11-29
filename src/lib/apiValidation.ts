import { NextResponse } from "next/server";
import type { z } from "zod";

const MAX_BODY_BYTES = 16 * 1024; // 16 KB cap prevents oversized JSON abuse

/**
 * Enforces an upper payload byte limit (`HTTP 413`), parses JSON safely (`400`),
 * and validates against the supplied Zod schema (`400`).
 */
export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  validationErrorMessage: string
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  const declaredLen = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLen) && declaredLen > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request payload exceeds maximum allowed size." },
        { status: 413 }
      ),
    };
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Malformed JSON request body." },
        { status: 400 }
      ),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Request payload exceeds maximum allowed size." },
        { status: 413 }
      ),
    };
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Malformed JSON request body." },
        { status: 400 }
      ),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: validationErrorMessage,
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

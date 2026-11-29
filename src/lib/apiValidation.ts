import { NextResponse } from "next/server";
import type { z } from "zod";

/**
 * Parses a JSON request body and validates it against the supplied Zod schema,
 * returning either the validated payload or a structured HTTP 400 response.
 */
export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  validationErrorMessage: string
): Promise<
  | { ok: true; data: T }
  | { ok: false; response: NextResponse }
> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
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

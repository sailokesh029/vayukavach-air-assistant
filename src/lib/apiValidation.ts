import { NextResponse } from "next/server";
import type { z } from "zod";
import {
  computeImpactSummary,
  DEFAULT_ACTIVE_LEVERS,
  type ImpactSummary,
} from "./impactModel";
import { enforceRouteRateLimit } from "./rateLimit";
import type { PlanRequest } from "./schemas";
import { getCityTelemetry, type CityTelemetry } from "./telemetry";

const MAX_BODY_BYTES = 16 * 1024; // 16 KB cap prevents oversized JSON abuse

/**
 * Enforces an upper payload byte limit (`HTTP 413`), parses JSON safely (`400`),
 * and validates against the supplied Zod schema (`400`).
 */
async function parseJsonBody<T>(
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

interface HouseholdRouteConfig<TReq extends PlanRequest, TRes> {
  scope: string;
  rateLimit: number;
  schema: z.ZodType<TReq>;
  validationError: string;
  serverError: string;
  resolveResponse: (ctx: {
    payload: TReq;
    telemetry: CityTelemetry;
    impact: ImpactSummary;
  }) => Promise<TRes> | TRes;
}

/**
 * Runs rate limiting, 16 KB body parsing, schema validation, live telemetry +
 * impact resolution, and uniform error handling for household API routes.
 */
export async function executeHouseholdPostRoute<
  TReq extends PlanRequest,
  TRes,
>(
  request: Request,
  config: HouseholdRouteConfig<TReq, TRes>
): Promise<NextResponse> {
  const limited = enforceRouteRateLimit(
    request,
    config.scope,
    config.rateLimit
  );
  if (limited) return limited;

  const parsed = await parseJsonBody(
    request,
    config.schema,
    config.validationError
  );
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const payload = parsed.data;
    const telemetry = await getCityTelemetry(payload.city);
    const impact = computeImpactSummary(
      telemetry,
      payload,
      DEFAULT_ACTIVE_LEVERS
    );
    const body = await config.resolveResponse({ payload, telemetry, impact });
    return NextResponse.json(body);
  } catch (err) {
    console.error(
      `[api/${config.scope}]`,
      err instanceof Error ? err.name : "UnknownError"
    );
    return NextResponse.json({ error: config.serverError }, { status: 500 });
  }
}

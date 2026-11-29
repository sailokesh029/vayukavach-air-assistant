import { NextResponse } from "next/server";
import { enforceRouteRateLimit } from "@/lib/rateLimit";

export const maxDuration = 10;

const LOCATE_TIMEOUT_MS = 4500;

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state_district?: string;
  county?: string;
  state?: string;
}

interface NominatimReverseResponse {
  address?: NominatimAddress;
}

function parseCoordinatePair(
  rawLat: string | null,
  rawLon: string | null
): { lat: number; lon: number } | null {
  if (!rawLat?.trim() || !rawLon?.trim()) {
    return null;
  }
  const lat = Number(rawLat);
  const lon = Number(rawLon);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }
  return { lat, lon };
}

function extractNormalizedCity(address?: NominatimAddress): string | null {
  const rawCity =
    address?.city ??
    address?.town ??
    address?.municipality ??
    address?.village ??
    address?.state_district ??
    address?.county ??
    address?.state;

  if (!rawCity) return null;

  // Collapse whitespace first so trailing suffix match runs in linear time
  const normalized = rawCity.replace(/\s+/g, " ").trim();
  return normalized
    .replace(/ (?:District|Division|Municipal Corporation)$/i, "")
    .replace(/[^a-zA-Z0-9\s,.-]/g, "")
    .trim()
    .slice(0, 60);
}

/**
 * Reverse-geocodes browser GPS coordinates via OpenStreetMap Nominatim into a
 * schema-compatible Indian city name.
 */
export async function GET(request: Request) {
  const limited = enforceRouteRateLimit(request, "locate", 60);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const coords = parseCoordinatePair(
    searchParams.get("lat"),
    searchParams.get("lon")
  );

  if (!coords) {
    return NextResponse.json(
      { error: "Valid latitude and longitude coordinates are required." },
      { status: 400 }
    );
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat.toFixed(
      4
    )}&lon=${coords.lon.toFixed(4)}&zoom=10&addressdetails=1`;

    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "VayuKavach/1.0 (https://vayukavach-air-assistant.vercel.app)",
      },
      signal: AbortSignal.timeout(LOCATE_TIMEOUT_MS),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Unable to resolve city from coordinates." },
        { status: 502 }
      );
    }

    const json = (await res.json()) as NominatimReverseResponse;
    const cleaned = extractNormalizedCity(json.address);

    if (cleaned === null) {
      return NextResponse.json(
        { error: "Could not match a named city at your coordinates." },
        { status: 404 }
      );
    }

    if (cleaned.length < 2) {
      return NextResponse.json(
        { error: "Resolved location name is unsupported; enter city manually." },
        { status: 422 }
      );
    }

    return NextResponse.json({ city: cleaned });
  } catch {
    return NextResponse.json(
      { error: "Location lookup timed out; please enter your city name." },
      { status: 504 }
    );
  }
}

import { NextResponse } from "next/server";

export const maxDuration = 10;

interface NominatimReverseResponse {
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    state_district?: string;
    county?: string;
    state?: string;
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLat = searchParams.get("lat");
  const rawLon = searchParams.get("lon");

  if (
    rawLat === null ||
    rawLon === null ||
    rawLat.trim() === "" ||
    rawLon.trim() === ""
  ) {
    return NextResponse.json(
      { error: "Valid latitude and longitude coordinates are required." },
      { status: 400 }
    );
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
    return NextResponse.json(
      { error: "Valid latitude and longitude coordinates are required." },
      { status: 400 }
    );
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(
      4
    )}&lon=${lon.toFixed(4)}&zoom=10&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "VayuKavach/1.0 (https://vayukavach-air-assistant.vercel.app)",
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Unable to resolve city from coordinates." },
        { status: 502 }
      );
    }

    const json = (await res.json()) as NominatimReverseResponse;
    const addr = json.address;
    const rawCity =
      addr?.city ??
      addr?.town ??
      addr?.municipality ??
      addr?.village ??
      addr?.state_district ??
      addr?.county ??
      addr?.state;

    if (!rawCity) {
      return NextResponse.json(
        { error: "Could not match a named city at your coordinates." },
        { status: 404 }
      );
    }

    // Keep characters compatible with PlanRequestSchema.city validation
    const cleaned = rawCity
      .replace(/\s+(District|Division|Municipal Corporation)$/i, "")
      .replace(/[^a-zA-Z0-9\s,.\-]/g, "")
      .trim()
      .slice(0, 60);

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

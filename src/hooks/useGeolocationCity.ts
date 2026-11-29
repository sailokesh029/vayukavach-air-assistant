"use client";

import { useCallback, useState } from "react";

/**
 * Resolves the user's current browser geolocation into a schema-safe Indian city
 * via `/api/locate`, exposing clean loading and permission-error states.
 */
export function useGeolocationCity(onCityResolved: (city: string) => void) {
  const [isLocating, setIsLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  const locateCurrentCity = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocateError("GPS location is unavailable in this browser; enter a city name.");
      return;
    }

    setIsLocating(true);
    setLocateError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locate?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          const json = (await res.json()) as { city?: string; error?: string };
          if (!res.ok || !json.city) {
            setLocateError(json.error || "Unable to match city from GPS.");
            setIsLocating(false);
            return;
          }
          setIsLocating(false);
          onCityResolved(json.city);
        } catch {
          setLocateError("Location service unreachable; enter city manually.");
          setIsLocating(false);
        }
      },
      () => {
        setLocateError("Location permission denied; pick a preset or enter a city.");
        setIsLocating(false);
      },
      { timeout: 6000, maximumAge: 300000 }
    );
  }, [onCityResolved]);

  return {
    isLocating,
    locateError,
    setLocateError,
    locateCurrentCity,
  };
}

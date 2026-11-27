import { describe, expect, it } from "vitest";
import { computeCpcbNaqi, computeSubIndex } from "@/lib/cpcb";

describe("CPCB NAQI & Delhi-NCR GRAP Engine", () => {
  it("computes exact CPCB PM2.5 sub-indices across all 6 severity bands", () => {
    expect(computeSubIndex("PM2.5", 15)).toBe(25); // Good (0-50)
    expect(computeSubIndex("PM2.5", 45)).toBe(76); // Satisfactory (51-100)
    expect(computeSubIndex("PM2.5", 75)).toBe(151); // Moderate (101-200)
    expect(computeSubIndex("PM2.5", 105)).toBe(251); // Poor (201-300)
    expect(computeSubIndex("PM2.5", 185)).toBe(351); // Very Poor (301-400)
    expect(computeSubIndex("PM2.5", 350)).toBe(441); // Severe (401-500)
  });

  it("selects the highest sub-index as dominant pollutant and converts CO µg/m³ to mg/m³", () => {
    const result = computeCpcbNaqi("Mumbai", {
      pm25: 40, // subIndex ~67
      pm10: 280, // Poor: 201..300 (~231)
      no2: 50,
      so2: 12,
      coUgM3: 1500, // 1.5 mg/m³ -> Satisfactory (~76)
      o3: 40,
    });

    expect(result.dominantPollutant).toBe("PM10");
    expect(result.category).toBe("Poor");
    expect(result.naqi).toBeGreaterThanOrEqual(201);
    expect(result.subIndices.find((s) => s.pollutant === "CO")?.unit).toBe(
      "mg/m³"
    );
  });

  it("attaches GRAP Stages I–IV strictly for Delhi-NCR cities and null for all others", () => {
    const severeReadings = {
      pm25: 380,
      pm10: 460,
      no2: 90,
      so2: 20,
      coUgM3: 1800,
      o3: 45,
    };

    const delhi = computeCpcbNaqi("Delhi", severeReadings);
    expect(delhi.advisoryScope).toBe("DELHI_NCR_GRAP");
    expect(delhi.grap?.stage).toBe("Stage IV");

    const noida = computeCpcbNaqi("Noida", { ...severeReadings, pm25: 185, pm10: 290 });
    expect(noida.advisoryScope).toBe("DELHI_NCR_GRAP");
    expect(noida.grap?.stage).toBe("Stage II");

    for (const nonNcr of ["Hyderabad", "Bengaluru", "Mumbai", "Patna"]) {
      const assessment = computeCpcbNaqi(nonNcr, severeReadings);
      expect(assessment.advisoryScope).toBe("CPCB_NAQI");
      expect(assessment.grap).toBeNull();
    }
  });
});

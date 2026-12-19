export type JmaIntensityPoint = {
  id: string;
  name: string;
  intensityLabel: string;
  latitude: number;
  longitude: number;
};

type JmaIntensityStation = {
  Name?: string;
  Int?: string;
  latlon?: {
    lat?: number;
    lon?: number;
  };
};

type JmaCity = {
  Name?: string;
  IntensityStation?: JmaIntensityStation[] | "";
};

type JmaArea = {
  City?: JmaCity[];
};

type JmaPref = {
  Area?: JmaArea[];
};

type JmaDetailResponse = {
  Body?: {
    Intensity?: {
      Observation?: {
        Pref?: JmaPref[];
      };
    };
  };
};

const JMA_DETAIL_BASE = "https://www.jma.go.jp/bosai/quake/data/";
const DETAIL_FILE_PATTERN = /^\d{14}_\d{14}_[A-Za-z0-9]+_\d+\.json$/;

export async function fetchJmaIntensityPoints(detail: string): Promise<JmaIntensityPoint[]> {
  if (!DETAIL_FILE_PATTERN.test(detail)) {
    throw new Error("Invalid JMA detail file");
  }

  const response = await fetch(`${JMA_DETAIL_BASE}${encodeURIComponent(detail)}`);

  if (!response.ok) {
    throw new Error(`JMA detail request failed: ${response.status}`);
  }

  const payload = (await response.json()) as JmaDetailResponse;

  return extractIntensityPoints(payload);
}

function extractIntensityPoints(payload: JmaDetailResponse): JmaIntensityPoint[] {
  const prefs = payload.Body?.Intensity?.Observation?.Pref ?? [];
  const points: JmaIntensityPoint[] = [];

  for (const pref of prefs) {
    for (const area of pref.Area ?? []) {
      for (const city of area.City ?? []) {
        const stations = Array.isArray(city.IntensityStation) ? city.IntensityStation : [];

        for (const station of stations) {
          const latitude = station.latlon?.lat;
          const longitude = station.latlon?.lon;

          if (typeof latitude !== "number" || typeof longitude !== "number") {
            continue;
          }

          const rawIntensity = (station.Int ?? "").trim();

          points.push({
            id: `${city.Name ?? "city"}-${station.Name ?? "station"}-${latitude}-${longitude}`,
            name: station.Name ?? city.Name ?? "観測点",
            intensityLabel: rawIntensity ? `震度${rawIntensity}` : "震度不明",
            latitude,
            longitude
          });
        }
      }
    }
  }

  return points;
}

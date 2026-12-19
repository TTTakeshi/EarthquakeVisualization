import { magnitudeTone, type EarthquakeEvent } from "@/lib/earthquakes";

export type MapBounds = {
  north: number;
  south: number;
  east: number;
  west: number;
};

export type MapPresetId =
  | "japan"
  | "hokkaido"
  | "tohoku"
  | "kanto"
  | "chubu"
  | "kinki"
  | "chugoku-shikoku"
  | "kyushu-okinawa"
  | "custom";

export type VideoResolution = "1280x720" | "1920x1080";

export type EarthquakeVideoSettings = {
  durationPerDay: number;
  minimumMagnitude: number;
  resolution: VideoResolution;
  frameRate: number;
  mapBounds: MapBounds;
  mapRangeLabel: string;
};

export type EarthquakeVideoDay = {
  date: string;
  events: EarthquakeEvent[];
};

export const mapPresets: Array<{ id: Exclude<MapPresetId, "custom">; label: string; bounds: MapBounds }> =
  [
    { id: "japan", label: "日本全域", bounds: { north: 46, south: 24, east: 154, west: 122 } },
    { id: "hokkaido", label: "北海道", bounds: { north: 46, south: 41, east: 146, west: 139 } },
    { id: "tohoku", label: "東北", bounds: { north: 42, south: 36, east: 143, west: 139 } },
    { id: "kanto", label: "関東", bounds: { north: 37, south: 34, east: 141, west: 138 } },
    { id: "chubu", label: "中部", bounds: { north: 38, south: 34, east: 140, west: 135 } },
    { id: "kinki", label: "近畿", bounds: { north: 36, south: 33, east: 137, west: 134 } },
    {
      id: "chugoku-shikoku",
      label: "中国・四国",
      bounds: { north: 36, south: 31, east: 135, west: 131 }
    },
    {
      id: "kyushu-okinawa",
      label: "九州・沖縄",
      bounds: { north: 34, south: 24, east: 132, west: 122 }
    }
  ];

const japanPolygons = [
  [
    [39.1809, 141.8846],
    [38.1740, 140.9595],
    [37.1421, 140.9764],
    [36.3440, 140.5998],
    [35.8429, 140.7741],
    [35.1381, 140.2533],
    [34.6676, 138.9755],
    [34.6063, 137.2176],
    [33.4648, 135.7930],
    [33.8491, 135.1210],
    [34.5965, 135.0794],
    [34.3759, 133.3403],
    [33.9049, 132.1568],
    [33.8858, 130.9861],
    [33.1500, 132.0000],
    [31.4504, 131.3328],
    [31.0296, 130.6863],
    [31.4182, 130.2024],
    [32.3195, 130.4477],
    [32.6103, 129.8147],
    [33.2961, 129.4085],
    [33.6042, 130.3539],
    [34.2327, 130.8785],
    [34.7497, 131.8842],
    [35.4334, 132.6177],
    [35.7316, 134.6083],
    [35.5271, 135.6775],
    [37.3050, 136.7238],
    [36.8274, 137.3906],
    [37.8275, 138.8576],
    [38.2160, 139.4264],
    [39.4388, 140.0548],
    [40.5633, 139.8834],
    [41.1950, 140.3058],
    [41.3786, 141.3690],
    [39.9916, 141.9143],
    [39.1809, 141.8846]
  ],
  [
    [43.9609, 144.6134],
    [44.3847, 145.3208],
    [43.2621, 145.5431],
    [42.9884, 144.0597],
    [41.9952, 143.1839],
    [42.6788, 141.6115],
    [41.5846, 141.0673],
    [41.5696, 139.9551],
    [42.5638, 139.8175],
    [43.3333, 140.3121],
    [43.3888, 141.3805],
    [44.7721, 141.6720],
    [45.5515, 141.9676],
    [44.5104, 143.1429],
    [44.1741, 143.9102],
    [43.9609, 144.6134]
  ],
  [
    [33.4636, 132.3712],
    [34.0603, 132.9244],
    [33.9446, 133.4930],
    [34.3649, 133.9041],
    [34.1492, 134.6384],
    [33.8063, 134.7664],
    [33.2012, 134.2034],
    [33.5220, 133.7929],
    [33.2896, 133.2803],
    [32.7046, 133.0149],
    [32.9894, 132.3631],
    [33.4636, 132.3712]
  ],
  [
    [26.86, 128.26],
    [26.58, 128.10],
    [26.34, 127.84],
    [26.12, 127.66],
    [26.25, 127.54],
    [26.53, 127.72],
    [26.86, 128.26]
  ]
] as const;

export function getMapBounds(
  presetId: MapPresetId,
  customBounds: MapBounds
): MapBounds {
  if (presetId === "custom") {
    return customBounds;
  }

  return mapPresets.find((preset) => preset.id === presetId)?.bounds ?? mapPresets[0].bounds;
}

export function getMapRangeLabel(presetId: MapPresetId): string {
  if (presetId === "custom") {
    return "カスタム範囲";
  }

  return mapPresets.find((preset) => preset.id === presetId)?.label ?? "日本全域";
}

export function validateMapBounds(bounds: MapBounds): string | undefined {
  if (
    !Number.isFinite(bounds.north) ||
    !Number.isFinite(bounds.south) ||
    !Number.isFinite(bounds.east) ||
    !Number.isFinite(bounds.west)
  ) {
    return "地図の範囲には数値を入力してください。";
  }

  if (bounds.north <= bounds.south || bounds.east <= bounds.west) {
    return "北緯は南緯より大きく、東経は西経より大きい必要があります。";
  }

  return undefined;
}

export function drawEarthquakeVideoFrame(
  canvas: HTMLCanvasElement,
  day: EarthquakeVideoDay,
  settings: EarthquakeVideoSettings
) {
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D context is unavailable");
  }

  const width = canvas.width;
  const height = canvas.height;
  const bounds = settings.mapBounds;
  const project = (latitude: number, longitude: number) => ({
    x: ((longitude - bounds.west) / (bounds.east - bounds.west)) * width,
    y: ((bounds.north - latitude) / (bounds.north - bounds.south)) * height
  });

  context.clearRect(0, 0, width, height);
  context.fillStyle = "#07111d";
  context.fillRect(0, 0, width, height);

  drawGrid(context, width, height, bounds);
  drawJapanSilhouette(context, project, bounds);

  const visibleEvents = day.events.filter(
    (event) =>
      event.magnitude >= settings.minimumMagnitude &&
      event.latitude >= bounds.south &&
      event.latitude <= bounds.north &&
      event.longitude >= bounds.west &&
      event.longitude <= bounds.east
  );

  for (const event of visibleEvents) {
    const point = project(event.latitude, event.longitude);
    const size = Math.max(10, Math.min(34, 8 + event.magnitude * 2));
    const tone = magnitudeTone(event.magnitude);
    const color = tone === "danger" ? "#ff6c63" : tone === "warning" ? "#ffb35c" : "#5be7d5";

    context.beginPath();
    context.arc(point.x, point.y, size, 0, Math.PI * 2);
    context.fillStyle = `${color}33`;
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = Math.max(2, size * 0.12);
    context.stroke();
    context.beginPath();
    context.arc(point.x, point.y, Math.max(3, size * 0.24), 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }

  drawOverlay(context, width, height, day, visibleEvents.length, settings);
}

export function isMediaRecorderSupported() {
  return (
    typeof MediaRecorder !== "undefined" &&
    typeof HTMLCanvasElement !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function"
  );
}

export function recordEarthquakeVideo(
  canvas: HTMLCanvasElement,
  days: EarthquakeVideoDay[],
  settings: EarthquakeVideoSettings,
  onProgress: (completed: number, total: number) => void,
  signal: AbortSignal
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError());
      return;
    }

    if (!isMediaRecorderSupported()) {
      reject(new Error("このブラウザは Canvas 動画録画に対応していません。"));
      return;
    }

    const mimeType = getSupportedMimeType();

    if (!mimeType) {
      reject(new Error("このブラウザで利用できる WebM エンコーダーがありません。"));
      return;
    }

    const stream = canvas.captureStream(settings.frameRate);
    const mediaRecorder = new MediaRecorder(stream, { mimeType });
    const chunks: Blob[] = [];
    let animationFrame = 0;
    let cancelled = false;
    let finished = false;

    const cleanup = () => {
      cancelAnimationFrame(animationFrame);
      signal.removeEventListener("abort", abortRecording);
      stream.getTracks().forEach((track) => track.stop());
    };

    const abortRecording = () => {
      cancelled = true;
      cancelAnimationFrame(animationFrame);

      if (mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
      }
    };

    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    mediaRecorder.onerror = () => {
      if (!finished) {
        finished = true;
        cleanup();
        reject(new Error("動画の録画中にエラーが発生しました。"));
      }
    };

    mediaRecorder.onstop = () => {
      if (finished) {
        return;
      }

      finished = true;
      cleanup();

      if (cancelled) {
        reject(createAbortError());
        return;
      }

      resolve(new Blob(chunks, { type: mediaRecorder.mimeType }));
    };

    signal.addEventListener("abort", abortRecording, { once: true });
    mediaRecorder.start(1000);

    const durationMs = settings.durationPerDay * 1000;
    const totalDurationMs = durationMs * days.length;
    const startedAt = performance.now();
    let currentDayIndex = -1;

    const render = (now: number) => {
      if (cancelled) {
        return;
      }

      const elapsedMs = now - startedAt;
      const nextDayIndex = Math.min(
        Math.floor(elapsedMs / durationMs),
        days.length - 1
      );

      if (nextDayIndex !== currentDayIndex) {
        currentDayIndex = nextDayIndex;
        onProgress(currentDayIndex + 1, days.length);
      }

      drawEarthquakeVideoFrame(canvas, days[currentDayIndex], settings);

      if (elapsedMs >= totalDurationMs) {
        mediaRecorder.stop();
        return;
      }

      animationFrame = requestAnimationFrame(render);
    };

    animationFrame = requestAnimationFrame(render);
  });
}

function getSupportedMimeType() {
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm"
  ];

  return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate));
}

function createAbortError() {
  return new DOMException("動画作成がキャンセルされました。", "AbortError");
}

function drawGrid(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  bounds: MapBounds
) {
  context.save();
  context.strokeStyle = "rgba(143, 163, 184, 0.14)";
  context.lineWidth = 1;

  for (let index = 0; index <= 10; index += 1) {
    const x = (width / 10) * index;
    const y = (height / 10) * index;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  context.fillStyle = "rgba(143, 163, 184, 0.72)";
  context.font = "600 16px sans-serif";
  context.fillText(
    `N ${bounds.north.toFixed(1)}  E ${bounds.west.toFixed(1)}`,
    18,
    42
  );
  context.fillText(
    `S ${bounds.south.toFixed(1)}  E ${bounds.east.toFixed(1)}`,
    18,
    height - 18
  );
  context.restore();
}

function drawJapanSilhouette(
  context: CanvasRenderingContext2D,
  project: (latitude: number, longitude: number) => { x: number; y: number },
  bounds: MapBounds
) {
  context.save();
  context.fillStyle = "rgba(91, 231, 213, 0.08)";
  context.strokeStyle = "rgba(91, 231, 213, 0.42)";
  context.lineWidth = 2;

  for (const polygon of japanPolygons) {
    context.beginPath();

    polygon.forEach(([latitude, longitude], index) => {
      const point = project(latitude, longitude);

      if (index === 0) {
        context.moveTo(point.x, point.y);
      } else {
        context.lineTo(point.x, point.y);
      }
    });

    context.closePath();
    context.fill();
    context.stroke();
  }

  const labels = [
    { text: "北海道", latitude: 43.6, longitude: 142.9 },
    { text: "本州", latitude: 36.8, longitude: 137.8 },
    { text: "四国", latitude: 33.5, longitude: 133.5 },
    { text: "九州", latitude: 32.2, longitude: 130.5 },
    { text: "沖縄", latitude: 26.4, longitude: 127.8 }
  ];

  context.fillStyle = "rgba(232, 242, 251, 0.74)";
  context.font = "700 16px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";

  for (const label of labels) {
    if (
      label.latitude < bounds.south ||
      label.latitude > bounds.north ||
      label.longitude < bounds.west ||
      label.longitude > bounds.east
    ) {
      continue;
    }

    const point = project(label.latitude, label.longitude);
    context.fillText(label.text, point.x, point.y);
  }

  context.restore();
}

function drawOverlay(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  day: EarthquakeVideoDay,
  eventCount: number,
  settings: EarthquakeVideoSettings
) {
  const scale = width / 1280;
  const panelWidth = Math.round(390 * scale);
  const panelHeight = Math.round(116 * scale);
  const left = Math.round(24 * scale);
  const top = Math.round(24 * scale);

  context.save();
  context.fillStyle = "rgba(6, 15, 27, 0.88)";
  context.strokeStyle = "rgba(91, 231, 213, 0.22)";
  context.lineWidth = Math.max(1, scale);
  context.beginPath();
  context.roundRect(left, top, panelWidth, panelHeight, 18 * scale);
  context.fill();
  context.stroke();

  context.fillStyle = "#e8f2fb";
  context.font = `700 ${Math.round(34 * scale)}px sans-serif`;
  context.fillText(day.date, left + 18 * scale, top + 42 * scale);
  context.fillStyle = "#8fa3b8";
  context.font = `600 ${Math.round(19 * scale)}px sans-serif`;
  context.fillText(
    `${settings.mapRangeLabel} / M${settings.minimumMagnitude.toFixed(1)}+`,
    left + 18 * scale,
    top + 74 * scale
  );
  context.fillStyle = eventCount === 0 ? "#8fa3b8" : "#5be7d5";
  context.font = `700 ${Math.round(21 * scale)}px sans-serif`;
  context.fillText(
    eventCount === 0 ? "この日の地震はありません" : `${eventCount}件の地震`,
    left + 18 * scale,
    top + 103 * scale
  );

  context.fillStyle = "rgba(6, 15, 27, 0.84)";
  context.beginPath();
  context.roundRect(
    width - 250 * scale,
    height - 58 * scale,
    226 * scale,
    38 * scale,
    12 * scale
  );
  context.fill();
  context.fillStyle = "#8fa3b8";
  context.font = `600 ${Math.round(16 * scale)}px sans-serif`;
  context.fillText(
    `1日 = ${settings.durationPerDay.toFixed(1)}秒`,
    width - 232 * scale,
    height - 33 * scale
  );
  context.restore();
}

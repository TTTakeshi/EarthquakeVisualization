import { spawn } from "node:child_process";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artifactDir = join(repoRoot, "artifacts");
const frameDir = join(artifactDir, "earthquake-2026-frames");
const outputGif = join(artifactDir, "earthquake-2026.gif");
const outputMp4 = join(artifactDir, "earthquake-2026.mp4");
const timelineJson = join(artifactDir, "earthquake-2026-timeline.json");
const nextDistDir = join(repoRoot, ".next-capture");
const nextEnvPath = join(repoRoot, "next-env.d.ts");
const tsconfigPath = join(repoRoot, "tsconfig.json");
const serverUrl = "http://127.0.0.1:3100";
const dashboardUrl = `${serverUrl}/EarthquakeVisualization/?capture=year-2026`;
const nextCli = join(repoRoot, "node_modules", "next", "dist", "bin", "next");
const minimumMagnitude = 4.5;

function wait(milliseconds) {
  return new Promise((resolveWait) => setTimeout(resolveWait, milliseconds));
}

async function waitForServer() {
  const deadline = Date.now() + 60_000;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(dashboardUrl);

      if (response.ok) {
        return;
      }

    } catch {
      // The Next.js server may still be starting.
    }

    await wait(500);
  }

  throw new Error("Next.js server did not become ready within 60 seconds");
}

async function isServerReady() {
  try {
    const response = await fetch(dashboardUrl);
    return response.ok;
  } catch {
    return false;
  }
}

function parseDailyArchivePage(html, date) {
  const preMatch = html.match(/<pre>([\s\S]*?)<\/pre>/);

  if (!preMatch) {
    throw new Error(`JMA ${date} archive did not contain an earthquake list`);
  }

  const linePattern =
    /^2026\s+(\d{1,2})\s+(\d{1,2})\s+(\d{2}:\d{2})\s+(\d{1,2}\.\d)\s+(\d{1,2})°\s*(\d{1,2}\.\d)'N\s+(\d{1,3})°\s*(\d{1,2}\.\d)'E\s+(-?\d+)\s+(-?[\d.]+|-)\s+(.+?)\s*$/gm;
  const items = [];
  const [, monthText, dayText] = date.split("-");

  for (const match of preMatch[1].matchAll(linePattern)) {
    const [
      ,
      recordMonthText,
      recordDayText,
      timeText,
      secondsText,
      latitudeDegrees,
      latitudeMinutes,
      longitudeDegrees,
      longitudeMinutes,
      depthText,
      magnitudeText,
      place
    ] = match;

    if (
      Number(recordMonthText) !== Number(monthText) ||
      Number(recordDayText) !== Number(dayText)
    ) {
      continue;
    }

    const magnitude = Number.parseFloat(magnitudeText);

    if (!Number.isFinite(magnitude) || magnitude < minimumMagnitude) {
      continue;
    }

    const [hour, minute] = timeText.split(":");
    const [second, tenth] = secondsText.split(".");
    const monthTextPadded = monthText.padStart(2, "0");
    const dayTextPadded = dayText.padStart(2, "0");
    const latitude = Number(latitudeDegrees) + Number(latitudeMinutes) / 60;
    const longitude = Number(longitudeDegrees) + Number(longitudeMinutes) / 60;
    const depthKm = Number.parseInt(depthText, 10);
    const eid = `2026${monthTextPadded}${dayTextPadded}${hour}${minute}${second}${tenth}`;
    const at = `2026-${monthTextPadded}-${dayTextPadded}T${timeText}:${secondsText}+09:00`;
    const depthMeters = Math.round(depthKm * 1000);

    items.push({
      eid,
      at,
      ttl: "震源・震度情報",
      anm: place.trim(),
      cod: `+${latitude.toFixed(4)}+${longitude.toFixed(4)}-${depthMeters}/`,
      mag: magnitudeText
    });
  }

  return items;
}

async function fetchYearArchiveItems() {
  const items = [];
  const start = Date.UTC(2026, 0, 1);

  for (let index = 0; index < 365; index += 1) {
    const date = new Date(start + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const archiveDate = date.replaceAll("-", "");
    const archiveUrl = `https://www.data.jma.go.jp/svd/eqev/data/daily_map/${archiveDate}.html`;
    const response = await fetch(archiveUrl);

    if (response.status === 404) {
      continue;
    }

    if (!response.ok) {
      throw new Error(`JMA ${date} archive request failed: ${response.status}`);
    }

    const html = await response.text();
    items.push(...parseDailyArchivePage(html, date));
  }

  if (items.length === 0) {
    throw new Error("No M4.5+ 2026 earthquake events were found in the JMA archive");
  }

  return items.sort((left, right) => left.at.localeCompare(right.at));
}

function buildYearTimeline(items) {
  const start = Date.UTC(2026, 0, 1);

  return Array.from({ length: 365 }, (_, index) => {
    const date = new Date(start + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    return {
      date,
      eventCount: items.filter((item) => item.at.startsWith(date)).length
    };
  });
}

function runCommand(command, args) {
  return new Promise((resolveCommand, rejectCommand) => {
    const process = spawn(command, args, {
      cwd: repoRoot,
      stdio: "inherit"
    });

    process.once("error", rejectCommand);
    process.once("exit", (code) => {
      if (code === 0) {
        resolveCommand();
      } else {
        rejectCommand(new Error(`${command} exited with code ${code}`));
      }
    });
  });
}

async function captureFrames() {
  await mkdir(frameDir, { recursive: true });
  const yearItems = await fetchYearArchiveItems();
  const dailyTimeline = buildYearTimeline(yearItems);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1
  });

  try {
    await page.route("**/bosai/quake/data/list.json", (route) => {
      return route.fulfill({
        body: JSON.stringify(yearItems),
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" }
      });
    });
    await page.goto(`${dashboardUrl}&day=${dailyTimeline[0].date}`, {
      waitUntil: "domcontentloaded",
      timeout: 60_000
    });
    const mapFrame = page.locator(".map-frame");

    for (let index = 0; index < dailyTimeline.length; index += 1) {
      const day = dailyTimeline[index];

      if (index > 0) {
        await page.evaluate((date) => {
          window.dispatchEvent(
            new CustomEvent("capture-day-change", { detail: { day: date } })
          );
        }, day.date);
      }

      await page.waitForFunction(
        ({ date, count }) => {
          const frame = document.querySelector(".map-frame");
          return (
            frame?.getAttribute("data-capture-mode") === "true" &&
            frame?.getAttribute("data-capture-day") === date &&
            frame?.getAttribute("data-capture-ready") === "true" &&
            document.querySelectorAll("[data-earthquake-id]").length === count
          );
        },
        { date: day.date, count: day.eventCount },
        { timeout: 60_000 }
      );
      await page.locator(".map-canvas").waitFor({ state: "visible", timeout: 60_000 });
      await page.waitForTimeout(500);
      await page.evaluate(
        ({ date, count }) => {
          const frame = document.querySelector(".map-frame");

          if (!frame) {
            throw new Error("Map frame was not found");
          }

          frame.style.position = "relative";
          let overlay = frame.querySelector("[data-capture-overlay]");

          if (!overlay) {
            overlay = document.createElement("div");
            overlay.setAttribute("data-capture-overlay", "");
            Object.assign(overlay.style, {
              position: "absolute",
              left: "14px",
              bottom: "14px",
              zIndex: "1000",
              padding: "8px 12px",
              borderRadius: "10px",
              background: "rgba(6, 15, 27, 0.88)",
              color: "#ffffff",
              font: "700 18px sans-serif",
              pointerEvents: "none"
            });
            frame.appendChild(overlay);
          }

          overlay.textContent = `${date}  M4.5+  ${count}件`;
        },
        { date: day.date, count: day.eventCount }
      );

      const framePath = join(frameDir, `frame-${String(index + 1).padStart(4, "0")}.png`);
      await mapFrame.screenshot({ path: framePath, animations: "disabled" });

      if (index > 0 && index % 10 === 0) {
        console.log(`Captured ${index + 1}/${dailyTimeline.length} frames`);
      }
    }

    await writeFile(timelineJson, `${JSON.stringify(dailyTimeline, null, 2)}\n`, "utf8");

    const capturedCount = (await readdir(frameDir)).filter((file) => /^frame-\d{4}\.png$/.test(file)).length;

    if (capturedCount !== dailyTimeline.length) {
      throw new Error(`Expected ${dailyTimeline.length} daily frames but found ${capturedCount}`);
    }

    console.log(`Captured ${dailyTimeline.length} 2026 daily frames`);
  } finally {
    await browser.close();
  }
}

async function createGif() {
  await runCommand("ffmpeg", [
    "-y",
    "-framerate",
    "2",
    "-i",
    join(frameDir, "frame-%04d.png"),
    "-vf",
    "scale=1080:810:force_original_aspect_ratio=decrease,pad=1080:810:(ow-iw)/2:(oh-ih)/2:color=black",
    "-fps_mode",
    "passthrough",
    "-gifflags",
    "-offsetting-transdiff",
    "-loop",
    "0",
    outputGif
  ]);
}

async function createMp4() {
  await runCommand("ffmpeg", [
    "-y",
    "-framerate",
    "2",
    "-i",
    join(frameDir, "frame-%04d.png"),
    "-vf",
    "scale=1080:810:force_original_aspect_ratio=decrease,pad=1080:810:(ow-iw)/2:(oh-ih)/2:color=black",
    "-fps_mode",
    "passthrough",
    "-an",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    outputMp4
  ]);
}

async function main() {
  const originalNextEnv = await readFile(nextEnvPath);
  const originalTsconfig = await readFile(tsconfigPath);

  await rm(frameDir, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 1_000
  });
  await rm(outputGif, { force: true });
  await rm(outputMp4, { force: true });
  await rm(nextDistDir, { recursive: true, force: true });
  await mkdir(artifactDir, { recursive: true });

  const serverReady = await isServerReady();
  const server = serverReady
    ? null
    : spawn(process.execPath, [nextCli, "dev", "--webpack", "--hostname", "127.0.0.1", "--port", "3100"], {
        cwd: repoRoot,
        env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_DIST_DIR: ".next-capture" },
        stdio: "inherit"
      });

  try {
    if (!serverReady) {
      await waitForServer();
    }

    await captureFrames();
    await createGif();
    await createMp4();
  } finally {
    server?.kill("SIGTERM");
    await writeFile(nextEnvPath, originalNextEnv);
    await writeFile(tsconfigPath, originalTsconfig);
  }

  await rm(frameDir, { recursive: true, force: true });
  await rm(nextDistDir, { recursive: true, force: true });
  console.log(`GIF created: ${outputGif}`);
  console.log(`MP4 created: ${outputMp4}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

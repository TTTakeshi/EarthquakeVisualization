import {
  buildDateList,
  parseDailyArchivePage,
  type JmaDailyItem
} from "@/lib/jma-daily-parser";
import {
  normalizeJmaEarthquakes,
  type JmaListEntry
} from "@/lib/jma";
import type { EarthquakeEvent } from "@/lib/earthquakes";

const JMA_DAILY_ARCHIVE_URL = "https://www.data.jma.go.jp/svd/eqev/data/daily_map";

export type JmaDailyDay = {
  date: string;
  events: EarthquakeEvent[];
};

export async function fetchJmaDailyRange(
  startDate: string,
  endDate: string,
  onProgress?: (completed: number, total: number) => void,
  signal?: AbortSignal
): Promise<JmaDailyDay[]> {
  const dates = buildDateList(startDate, endDate);
  const days: JmaDailyDay[] = [];

  for (let index = 0; index < dates.length; index += 1) {
    const date = dates[index];
    const items = await fetchJmaDailyItems(date, signal);

    days.push({
      date,
      events: normalizeJmaEarthquakes(items as JmaListEntry[], true)
    });
    onProgress?.(index + 1, dates.length);
  }

  return days;
}

async function fetchJmaDailyItems(date: string, signal?: AbortSignal): Promise<JmaDailyItem[]> {
  const archiveDate = date.replaceAll("-", "");
  const response = await fetch(`${JMA_DAILY_ARCHIVE_URL}/${archiveDate}.html`, {
    signal,
    cache: "force-cache"
  });

  if (response.status === 404) {
    return [];
  }

  if (!response.ok) {
    throw new Error(`JMA ${date} archive request failed: ${response.status}`);
  }

  return parseDailyArchivePage(await response.text(), date);
}

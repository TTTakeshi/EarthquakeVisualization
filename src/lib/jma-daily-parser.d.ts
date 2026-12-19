export type JmaDailyItem = {
  eid: string;
  at: string;
  ttl: "震源・震度情報";
  anm: string;
  cod: string;
  mag: string;
};

export function parseDailyArchivePage(
  html: string,
  date: string,
  minimumMagnitude?: number
): JmaDailyItem[];

export function buildDateList(startDate: string, endDate: string): string[];

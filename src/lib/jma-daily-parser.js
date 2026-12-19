const linePattern =
  /^(\d{4})\s+(\d{1,2})\s+(\d{1,2})\s+(\d{2}:\d{2})\s+(\d{1,2}\.\d)\s+(\d{1,2})°\s*(\d{1,2}\.\d)'N\s+(\d{1,3})°\s*(\d{1,2}\.\d)'E\s+(-?\d+)\s+(-?[\d.]+|-)\s+(.+?)\s*$/gm;

export function parseDailyArchivePage(html, date, minimumMagnitude = 0) {
  const preMatch = html.match(/<pre>([\s\S]*?)<\/pre>/);

  if (!preMatch) {
    throw new Error(`JMA ${date} archive did not contain an earthquake list`);
  }

  const [yearText, monthText, dayText] = date.split("-");
  const items = [];

  for (const match of preMatch[1].matchAll(linePattern)) {
    const [
      ,
      recordYearText,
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
      Number(recordYearText) !== Number(yearText) ||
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
    const eid = `${yearText}${monthTextPadded}${dayTextPadded}${hour}${minute}${second}${tenth}`;
    const at = `${date}T${timeText}:${secondsText}+09:00`;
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

export function buildDateList(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    throw new Error("Invalid date range");
  }

  const dates = [];

  for (let cursor = start.getTime(); cursor <= end.getTime(); cursor += 24 * 60 * 60 * 1000) {
    dates.push(new Date(cursor).toISOString().slice(0, 10));
  }

  return dates;
}

"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  getMapBounds,
  getMapRangeLabel,
  isMediaRecorderSupported,
  mapPresets,
  recordEarthquakeVideo,
  validateMapBounds,
  type EarthquakeVideoSettings,
  type MapBounds,
  type MapPresetId,
  type VideoResolution
} from "@/lib/earthquake-video";
import { buildDateList } from "@/lib/jma-daily-parser";
import { fetchJmaDailyRange } from "@/lib/jma-daily";

const minimumMagnitudeOptions = [0, 4, 4.5, 5, 5.5, 6];

export function EarthquakeVideoMaker() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [todayDate, setTodayDate] = useState("");
  const [mapPresetId, setMapPresetId] = useState<MapPresetId>("japan");
  const [customBounds, setCustomBounds] = useState<MapBounds>({
    north: 46,
    south: 24,
    east: 154,
    west: 122
  });
  const [durationPerDay, setDurationPerDay] = useState(0.5);
  const [minimumMagnitude, setMinimumMagnitude] = useState(4.5);
  const [resolution, setResolution] = useState<VideoResolution>("1280x720");
  const [status, setStatus] = useState("設定を確認してください");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [mediaRecorderSupported, setMediaRecorderSupported] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [downloadName, setDownloadName] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const today = getLocalDateString(new Date());
    const thirtyDaysAgo = getLocalDateString(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));

    setTodayDate(today);
    setStartDate(thirtyDaysAgo);
    setEndDate(today);
    setMediaRecorderSupported(isMediaRecorderSupported());
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const dateRangeError = useMemo(() => {
    if (!startDate || !endDate) {
      return "開始日と終了日を入力してください。";
    }

    if (startDate > endDate) {
      return "開始日は終了日以前にしてください。";
    }

    if (endDate > getTenYearEndDate(startDate)) {
      return "期間は最大10年までです。";
    }

    return "";
  }, [endDate, startDate]);

  const estimatedDays = useMemo(() => {
    if (dateRangeError) {
      return 0;
    }

    return buildDateList(startDate, endDate).length;
  }, [dateRangeError, endDate, startDate]);

  const customBoundsError =
    mapPresetId === "custom" ? validateMapBounds(customBounds) : undefined;
  const estimatedSeconds = estimatedDays * durationPerDay;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (dateRangeError) {
      setError(dateRangeError);
      return;
    }

    if (customBoundsError) {
      setError(customBoundsError);
      return;
    }

    if (!canvasRef.current) {
      setError("動画用の Canvas を初期化できませんでした。");
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setIsGenerating(true);
    setProgress(0);
    setStatus("気象庁データを取得中");

    try {
      const days = await fetchJmaDailyRange(
        startDate,
        endDate,
        (completed, total) => {
          setStatus(`気象庁データを取得中 (${completed}/${total}日)`);
          setProgress(Math.round((completed / total) * 40));
        },
        controller.signal
      );

      const [width, height] = resolution.split("x").map(Number);
      const canvas = canvasRef.current;
      canvas.width = width;
      canvas.height = height;

      const settings: EarthquakeVideoSettings = {
        durationPerDay,
        minimumMagnitude,
        resolution,
        frameRate: 30,
        mapBounds: getMapBounds(mapPresetId, customBounds),
        mapRangeLabel: getMapRangeLabel(mapPresetId)
      };

      setStatus("動画を録画中");
      setProgress(40);

      const blob = await recordEarthquakeVideo(
        canvas,
        days,
        settings,
        (completed, total) => {
          setStatus(`動画を録画中 (${completed}/${total}日)`);
          setProgress(40 + Math.round((completed / total) * 60));
        },
        controller.signal
      );

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }

      setPreviewUrl(URL.createObjectURL(blob));
      setDownloadName(`earthquake-${startDate}-${endDate}.webm`);
      setStatus("動画を生成しました");
      setProgress(100);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        setStatus("動画作成をキャンセルしました");
        setProgress(0);
      } else {
        setError(caught instanceof Error ? caught.message : "動画作成に失敗しました。");
        setStatus("動画作成に失敗しました");
      }
    } finally {
      controllerRef.current = null;
      setIsGenerating(false);
    }
  };

  const cancelGeneration = () => {
    controllerRef.current?.abort();
  };

  const updateCustomBounds = (key: keyof MapBounds, value: number) => {
    setCustomBounds((current) => ({ ...current, [key]: value }));
  };

  return (
    <section className="panel video-maker" aria-labelledby="video-maker-title">
      <div className="panel-header">
        <div>
          <span className="panel-kicker">earthquake video</span>
          <h2 id="video-maker-title">地震動画を作成</h2>
        </div>
        <div className="panel-badge">WebM / Canvas録画</div>
      </div>

      <form className="video-maker-grid" onSubmit={handleSubmit}>
        <div className="video-settings">
          <div className="video-field">
            <label htmlFor="video-map-range">地図の範囲</label>
            <select
              id="video-map-range"
              value={mapPresetId}
              disabled={isGenerating}
              onChange={(event) => setMapPresetId(event.target.value as MapPresetId)}
            >
              {mapPresets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value="custom">カスタム範囲</option>
            </select>
          </div>

          {mapPresetId === "custom" && (
            <div className="video-custom-bounds">
              <label>
                北緯
                <input
                  type="number"
                  min="-90"
                  max="90"
                  step="0.1"
                  value={customBounds.north}
                  disabled={isGenerating}
                  onChange={(event) =>
                    updateCustomBounds("north", Number(event.target.value))
                  }
                />
              </label>
              <label>
                南緯
                <input
                  type="number"
                  min="-90"
                  max="90"
                  step="0.1"
                  value={customBounds.south}
                  disabled={isGenerating}
                  onChange={(event) =>
                    updateCustomBounds("south", Number(event.target.value))
                  }
                />
              </label>
              <label>
                東経
                <input
                  type="number"
                  min="-180"
                  max="180"
                  step="0.1"
                  value={customBounds.east}
                  disabled={isGenerating}
                  onChange={(event) =>
                    updateCustomBounds("east", Number(event.target.value))
                  }
                />
              </label>
              <label>
                西経
                <input
                  type="number"
                  min="-180"
                  max="180"
                  step="0.1"
                  value={customBounds.west}
                  disabled={isGenerating}
                  onChange={(event) =>
                    updateCustomBounds("west", Number(event.target.value))
                  }
                />
              </label>
            </div>
          )}

          <div className="video-field-row">
            <div className="video-field">
              <label htmlFor="video-start-date">開始日</label>
              <input
                id="video-start-date"
                type="date"
                min="2013-01-01"
                max={todayDate}
                value={startDate}
                disabled={isGenerating}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>
            <div className="video-field">
              <label htmlFor="video-end-date">終了日</label>
              <input
                id="video-end-date"
                type="date"
                min="2013-01-01"
                max={todayDate}
                value={endDate}
                disabled={isGenerating}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </div>
          </div>

          <div className="video-field">
            <label htmlFor="video-duration">
              1日あたりの秒数 <strong>{durationPerDay.toFixed(1)}秒</strong>
            </label>
            <input
              id="video-duration"
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              value={durationPerDay}
              disabled={isGenerating}
              onChange={(event) => setDurationPerDay(Number(event.target.value))}
            />
          </div>

          <div className="video-field-row">
            <div className="video-field">
              <label htmlFor="video-magnitude">最小マグニチュード</label>
              <select
                id="video-magnitude"
                value={minimumMagnitude}
                disabled={isGenerating}
                onChange={(event) => setMinimumMagnitude(Number(event.target.value))}
              >
                {minimumMagnitudeOptions.map((magnitude) => (
                  <option key={magnitude} value={magnitude}>
                    {magnitude === 0 ? "すべて" : `M${magnitude.toFixed(1)}+`}
                  </option>
                ))}
              </select>
            </div>
            <div className="video-field">
              <label htmlFor="video-resolution">解像度</label>
              <select
                id="video-resolution"
                value={resolution}
                disabled={isGenerating}
                onChange={(event) => setResolution(event.target.value as VideoResolution)}
              >
                <option value="1280x720">1280x720 (HD)</option>
                <option value="1920x1080">1920x1080 (Full HD)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="video-summary">
          <div className="video-estimate">
            <span>対象日数</span>
            <strong>{estimatedDays}日</strong>
          </div>
          <div className="video-estimate">
            <span>推定再生時間</span>
            <strong>{formatDuration(estimatedSeconds)}</strong>
          </div>
          <div className="video-estimate">
            <span>出力形式</span>
            <strong>WebM</strong>
          </div>

          <div className="video-status" aria-live="polite">
            <span>{status}</span>
            <strong>{progress}%</strong>
          </div>
          <div className="video-progress" aria-hidden="true">
            <i style={{ width: `${progress}%` }} />
          </div>

          {error && (
            <p className="video-error" role="alert">
              {error}
            </p>
          )}

          {!mediaRecorderSupported && (
            <p className="video-error" role="alert">
              このブラウザは Canvas 動画録画に対応していません。Chrome または Edge をご利用ください。
            </p>
          )}

          <div className="video-actions">
            <button
              type="submit"
              className="video-primary-button"
              disabled={
                isGenerating ||
                !mediaRecorderSupported ||
                Boolean(dateRangeError) ||
                Boolean(customBoundsError)
              }
            >
              動画を作成
            </button>
            {isGenerating && (
              <button type="button" className="video-secondary-button" onClick={cancelGeneration}>
                キャンセル
              </button>
            )}
          </div>
        </div>
      </form>

      <canvas ref={canvasRef} className="video-canvas" width={1280} height={720} aria-hidden="true" />

      {previewUrl && (
        <div className="video-preview">
          <video controls src={previewUrl} />
          <a href={previewUrl} download={downloadName} className="video-download">
            WebM をダウンロード
          </a>
        </div>
      )}
    </section>
  );
}

function getLocalDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getTenYearEndDate(startDate: string) {
  const [year, month, day] = startDate.split("-").map(Number);
  const endYear = year + 10;
  const endMonthDayCount = new Date(Date.UTC(endYear, month, 0)).getUTCDate();
  const endDay = Math.min(day, endMonthDayCount);

  return `${endYear}-${String(month).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;
}

function formatDuration(seconds: number) {
  if (seconds < 60) {
    return `${seconds.toFixed(1)}秒`;
  }

  const minutes = Math.floor(seconds / 60);
  const remaining = Math.round(seconds % 60);

  return `${minutes}分${remaining}秒`;
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dropzone, Field, Fields, PrimaryAction } from "@/components/Layout";
import { SiteEvents } from "@/components/SiteEvents";
import { track } from "@/lib/shipsite-events";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

/**
 * The circle crop tool: the site's product. Everything runs in the visitor's
 * browser — the image is decoded here, framed in a circle here and exported
 * here; nothing is uploaded. The DOM contract: the root section carries
 * data-capability + data-operation + data-state (idle → working → success,
 * error names the cause), the controls carry their labels, and SiteEvents
 * reads the state changes for the funnel (task_start / task_complete /
 * task_error) while export-attempt / export / image-loaded / example-press
 * are tracked in their actions.
 */

const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const BORDER_PX = { none: 0, thin: 4, wide: 10 } as const;
type BorderKey = keyof typeof BORDER_PX;
type ToolState = "idle" | "working" | "success" | "error";
type Format = "png" | "jpeg" | "webp";
const SIZE_PRESETS = [256, 512, 1024, 2048];

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function CircleCropTool({
  strings: t,
  sampleSrc,
  sampleName = "sample.jpg",
}: {
  strings: UiStrings;
  /** The site's own sample image: pressing it runs the real flow on a real file. */
  sampleSrc?: string;
  sampleName?: string;
}) {
  const [state, setState] = useState<ToolState>("idle");
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");
  const [fileName, setFileName] = useState("");
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [zoom, setZoom] = useState(100);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [border, setBorder] = useState<BorderKey>("none");
  const [format, setFormat] = useState<Format>("png");
  const [preset, setPreset] = useState(1024);
  const [customSize, setCustomSize] = useState("");
  const [dropping, setDropping] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{ pointer: number; x: number; y: number; ox: number; oy: number } | null>(null);

  const size = customSize.trim()
    ? clamp(Number.parseInt(customSize, 10) || 1024, 16, 4096)
    : preset;
  const ready = state === "success" && bitmap !== null;

  /** Draw the framed preview: cover-fit, zoomed and panned, clipped to the circle. */
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bitmap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const css = canvas.clientWidth || 480;
    const S = Math.max(64, Math.round(css * dpr));
    if (canvas.width !== S) {
      canvas.width = S;
      canvas.height = S;
    }
    ctx.clearRect(0, 0, S, S);
    const z = zoom / 100;
    const scale = Math.max(S / bitmap.width, S / bitmap.height) * z;
    const dw = bitmap.width * scale;
    const dh = bitmap.height * scale;
    const dx = (S - dw) / 2 + (offset.x * S) / 2;
    const dy = (S - dh) / 2 + (offset.y * S) / 2;
    const r = S / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(bitmap, dx, dy, dw, dh);
    ctx.restore();
    const borderPx = (BORDER_PX[border] / 1024) * S;
    if (borderPx > 0) {
      ctx.beginPath();
      ctx.arc(r, r, r - borderPx / 2, 0, Math.PI * 2);
      ctx.lineWidth = borderPx;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
  }, [bitmap, zoom, offset, border]);

  useEffect(() => {
    draw();
  }, [draw, state]);

  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [draw]);

  const load = useCallback(
    async (blob: Blob, name: string) => {
      setError("");
      setExportError("");
      if (!ACCEPTED.includes(blob.type)) {
        setState("error");
        setError(t.errorBadType);
        return;
      }
      if (blob.size > MAX_BYTES) {
        setState("error");
        setError(t.errorTooLarge);
        return;
      }
      setState("working");
      try {
        const next = await createImageBitmap(blob);
        setBitmap((previous) => {
          previous?.close();
          return next;
        });
        setFileName(name);
        setOffset({ x: 0, y: 0 });
        setState("success");
        track("image-loaded", { operation: "file-transform" });
      } catch {
        setState("error");
        setError(t.errorBadType);
      }
    },
    [t],
  );

  // A pasted image enters the same flow as a chosen one.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const item = Array.from(event.clipboardData?.items ?? []).find((entry) => ACCEPTED.includes(entry.type));
      const file = item?.getAsFile();
      if (file) void load(file, file.name || "pasted-image.png");
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [load]);

  const loadSample = useCallback(async () => {
    if (!sampleSrc) return;
    track("example-press", { operation: "file-transform" });
    try {
      const response = await fetch(sampleSrc);
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      await load(blob, sampleName);
    } catch {
      setState("error");
      setError(t.sampleFailed);
    }
  }, [load, sampleName, sampleSrc, t]);

  const startOver = useCallback(() => {
    setBitmap((previous) => {
      previous?.close();
      return null;
    });
    setFileName("");
    setOffset({ x: 0, y: 0 });
    setZoom(100);
    setState("idle");
    setError("");
    setExportError("");
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const exportImage = useCallback(async () => {
    if (!bitmap) {
      inputRef.current?.focus();
      return;
    }
    setExportError("");
    track("export-attempt", { operation: "file-transform" });
    try {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no-context");
      const z = zoom / 100;
      const scale = Math.max(size / bitmap.width, size / bitmap.height) * z;
      const dw = bitmap.width * scale;
      const dh = bitmap.height * scale;
      const dx = (size - dw) / 2 + (offset.x * size) / 2;
      const dy = (size - dh) / 2 + (offset.y * size) / 2;
      const r = size / 2;
      if (format === "jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(r, r, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(bitmap, dx, dy, dw, dh);
      ctx.restore();
      const borderPx = (BORDER_PX[border] / 1024) * size;
      if (borderPx > 0) {
        ctx.beginPath();
        ctx.arc(r, r, r - borderPx / 2, 0, Math.PI * 2);
        ctx.lineWidth = borderPx;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
      }
      const mime = format === "png" ? "image/png" : format === "jpeg" ? "image/jpeg" : "image/webp";
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.92));
      if (!blob || blob.size === 0) throw new Error("empty-blob");
      const stem = (fileName || "image").replace(/\.[^.]+$/, "") || "image";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${stem}-circle.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      track("export", { operation: "file-transform", format });
    } catch {
      setExportError(t.exportFailed);
    }
  }, [bitmap, border, fileName, format, offset, size, t, zoom]);

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setOffset({
      x: clamp(drag.ox + ((event.clientX - drag.x) / rect.width) * 2, -1, 1),
      y: clamp(drag.oy + ((event.clientY - drag.y) / rect.height) * 2, -1, 1),
    });
  };
  const onPointerEnd = () => {
    dragRef.current = null;
  };

  return (
    <section
      className="ss-tool ss-lines"
      data-capability="circle-crop-png"
      data-operation="file-transform"
      data-state={state}
      data-error={state === "error" ? "input-invalid" : undefined}
      aria-label={t.toolLabel}
    >
      <SiteEvents />
      <div className="ss-tool-body" data-split="input">
        <div className="ss-tool-part">
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDropping(true);
            }}
            onDragLeave={() => setDropping(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDropping(false);
              const file = event.dataTransfer.files?.[0];
              if (file) void load(file, file.name);
            }}
          >
            <Dropzone
              over={dropping}
              choose={t.chooseImage}
              file={
                <input
                  ref={inputRef}
                  type="file"
                  accept={ACCEPTED.join(",")}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void load(file, file.name);
                  }}
                />
              }
            >
              {t.dropHint}
            </Dropzone>
          </div>
          <p className="crop-hint">{t.fileTypeHint}</p>
          {error ? (
            <p className="crop-error" role="alert">
              {error}
            </p>
          ) : null}
          {sampleSrc ? (
            <div className="crop-sample" data-shipsite-sample>
              <button type="button" className="ss-secondary" onClick={() => void loadSample()}>
                {t.trySample}
              </button>
              <span className="crop-sample-badge">{t.sampleBadge}</span>
              <p className="crop-credit">{t.sampleCredit}</p>
            </div>
          ) : null}
        </div>
        <div className="ss-tool-part">
          {state === "working" ? (
            <p className="crop-status" role="status">
              {t.decoding}
            </p>
          ) : null}
          {ready ? (
            <>
              <div className="crop-stage checkerboard">
                <canvas
                  ref={canvasRef}
                  className="crop-canvas"
                  role="img"
                  aria-label={t.previewAria}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerEnd}
                  onPointerCancel={onPointerEnd}
                  onDoubleClick={startOver}
                />
              </div>
              <p className="crop-caption">{formatMessage(t.resultReady, { name: fileName })}</p>
            </>
          ) : null}
        </div>
      </div>
      {/* Zoom and border shape the crop, so they exist once there is a crop to shape. */}
      {bitmap ? (
      <Fields columns={2}>
        <Field label={t.zoom} htmlFor="crop-zoom">
          <span className="crop-zoom-row">
            <input
              id="crop-zoom"
              type="range"
              min={100}
              max={300}
              step={5}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              aria-valuetext={`${zoom}${t.zoomUnit}`}
            />
            <output htmlFor="crop-zoom" className="crop-value">
              {zoom}
              {t.zoomUnit}
            </output>
          </span>
        </Field>
        <Field label={t.borderWidth} htmlFor="crop-border">
          <select
            id="crop-border"
            value={border}
            onChange={(event) => setBorder(event.target.value as BorderKey)}
          >
            <option value="none">{t.borderNone}</option>
            <option value="thin">{t.borderThin}</option>
            <option value="wide">{t.borderWide}</option>
          </select>
        </Field>
      </Fields>
      ) : null}
      <details className="ss-tool-more">
        <summary>{t.moreOptions}</summary>
        <Fields columns={3}>
          <Field label={t.exportSize} htmlFor="crop-preset">
            <select
              id="crop-preset"
              value={customSize.trim() ? "custom" : String(preset)}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "custom") {
                  setCustomSize((current) => current.trim() || "800");
                } else {
                  setCustomSize("");
                  setPreset(Number(value));
                }
              }}
            >
              {SIZE_PRESETS.map((option) => (
                <option key={option} value={String(option)}>
                  {option} × {option}
                </option>
              ))}
              <option value="custom">{t.exactPixels}</option>
            </select>
          </Field>
          <Field label={t.exactPixels} htmlFor="crop-custom">
            <input
              id="crop-custom"
              type="number"
              inputMode="numeric"
              min={16}
              max={4096}
              placeholder={t.sizePlaceholder}
              value={customSize}
              onChange={(event) => setCustomSize(event.target.value)}
            />
          </Field>
          <Field label={t.format} htmlFor="crop-format">
            <select id="crop-format" value={format} onChange={(event) => setFormat(event.target.value as Format)}>
              <option value="png">{t.formatPng}</option>
              <option value="jpeg">{t.formatJpeg}</option>
              <option value="webp">{t.formatWebp}</option>
            </select>
          </Field>
        </Fields>
      </details>
      <div className="crop-actions">
        <PrimaryAction
          type="button"
          aria-disabled={!ready}
          onClick={() => void exportImage()}
        >
          {ready
            ? format === "png"
              ? t.download
              : format === "jpeg"
                ? t.downloadJpeg
                : t.downloadWebp
            : t.notReadyCta}
        </PrimaryAction>
        {ready ? (
          <button type="button" className="ss-secondary" onClick={startOver}>
            {t.startOver}
          </button>
        ) : null}
      </div>
      {exportError ? (
        <p className="crop-error" role="alert">
          {exportError}
        </p>
      ) : null}
    </section>
  );
}

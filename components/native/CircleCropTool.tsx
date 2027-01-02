"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dropzone, Field, Fields, PrimaryAction } from "@/components/Layout";
import { track } from "@/lib/shipsite-events";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

/**
 * The circle crop bench. The visitor gives an image; a circle sits on it,
 * sized with the slider, moved by dragging (or the arrow keys) so any
 * aspect-ratio photo can be framed exactly; the export renders the
 * circle's inside at the chosen size, corners transparent, into a PNG.
 * Everything runs on this page: no upload, no model — the only wait is
 * reading the file itself.
 *
 * The DOM contract the plan fixes (tool-specs.json): the root carries
 * data-capability="circle-crop-tool" and data-operation="tool-spec"; each
 * spec input carries data-tool-input; the one element that carries the
 * result text carries data-tool-output.
 *
 * Measurement (owner-accounts.md "Events"): the export is an instant action
 * with no observable working state, so the root carries
 * data-shipsite-manual-tasks and the tool calls the one shared helper
 * track() (lib/shipsite-events.ts) itself, at the moment each thing
 * happens: task_start when a run starts, task_complete when the result is
 * there, task_error with a short reason of its own when the input or the
 * run fails — once each per run, never on page load, never for a render or
 * a restored result, and never a server-only event name. The helper gates
 * consent/DNT/GPC, marks automated browsers probe: 1 and posts to the
 * relative /api/_site/events.
 */

const MAX_BYTES = 16 * 1024 * 1024;
const SIZE_PRESETS = ["128", "256", "512", "1024"];
const MIN_CUSTOM = 16;
const MAX_CUSTOM = 4096;
const MIN_ZOOM = 10;
const MAX_ZOOM = 400;
const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const SAMPLE_EVENT = "cc:load-sample";

type Source = ImageBitmap | HTMLImageElement;
type ToolState = "idle" | "working" | "ready" | "result" | "error";
type Circle = { cx: number; cy: number; d: number };
type Dims = { w: number; h: number };
type ErrorKind = "no-file" | "bad-type" | "too-large" | "decode-failed" | "custom-range" | "export-failed" | "sample-failed";

function sourceSize(source: Source): Dims {
  if ("naturalWidth" in source) {
    return { w: source.naturalWidth, h: source.naturalHeight };
  }
  return { w: source.width, h: source.height };
}

/** The circle's centre stays on the picture. From 100% zoom up, the rim may
 * run past the picture's edge; the export fills that with transparency. */
function clampCircle(circle: Circle, dims: Dims): Circle {
  const d = Math.max(
    1,
    Math.min(circle.d, (dims.w * MAX_ZOOM) / 100, (dims.h * MAX_ZOOM) / 100),
  );
  const cx = Math.min(Math.max(circle.cx, 0), dims.w);
  const cy = Math.min(Math.max(circle.cy, 0), dims.h);
  return { cx, cy, d };
}

/** "#ab12" stays invalid; "#b01", "b01250" and "#b01250" come back as "#B01250"-shaped hex. */
function parseHex(input: string): string | null {
  const raw = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(raw)) return `#${raw.toLowerCase()}`;
  if (/^[0-9a-f]{3}$/i.test(raw)) return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`;
  return null;
}

export function CircleCropTool({
  strings: t,
  sampleSrc,
  sampleName,
}: {
  strings: UiStrings;
  sampleSrc?: string;
  sampleName?: string;
}) {
  const [state, setState] = useState<ToolState>("idle");
  const [errorKind, setErrorKind] = useState<ErrorKind | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [dims, setDims] = useState<Dims | null>(null);
  const [circle, setCircle] = useState<Circle | null>(null);
  const [size, setSize] = useState("512");
  const [customSize, setCustomSize] = useState("1024");
  const [borderOn, setBorderOn] = useState("off");
  const [borderColor, setBorderColor] = useState("");
  const [borderWidth, setBorderWidth] = useState("8");
  const [over, setOver] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const customRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bitmapRef = useRef<Source | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x0: number; y0: number; cx0: number; cy0: number } | null>(null);
  const loadingRef = useRef(false);
  /** The last run's outcome: retry=true only on the direct retry after a failure. */
  const lastRunRef = useRef<"ok" | "error" | null>(null);

  const customNumber = Number.parseInt(customSize, 10);
  const customValid =
    size !== "custom" ||
    (Number.isFinite(customNumber) && customNumber >= MIN_CUSTOM && customNumber <= MAX_CUSTOM);
  const effSize = size === "custom" ? (customValid ? customNumber : 0) : Number.parseInt(size, 10);
  const borderHex = borderColor.trim() ? parseHex(borderColor) : null;
  const borderValid = !borderColor.trim() || borderHex !== null;
  /** The ring's colour: the typed hex, or the page's ink when the ring is on
   * and no colour was typed — the job never blocks on an empty field. */
  const ringHex = borderOn === "on" ? (borderHex ?? "#241d0e") : null;
  const borderPx =
    borderOn === "on"
      ? Math.max(
          1,
          Math.min(
            Math.floor(effSize / 2) || 1,
            Math.round(Number(borderWidth)) || 8,
            20,
          ),
        )
      : 0;
  const ready = dims !== null && customValid && effSize >= MIN_CUSTOM;
  const zoomPct = dims && circle ? Math.round((circle.d / Math.min(dims.w, dims.h)) * 100) : 100;

  /** The answer the current settings produce: the export size and its PNG
   * readout. Shown when a picture is ready and — computed from the visible
   * defaults — on arrival, so the first screen already holds a real answer
   * instead of waiting for a click. */
  const answerText =
    borderPx > 0 && ringHex
      ? `${effSize} × ${effSize} · ${formatMessage(t.statusBorder, { width: borderPx })} · ${t.statusTail}`
      : `${effSize} × ${effSize} · ${t.statusTail}`;
  const statusText =
    state === "error"
      ? errorKind === "no-file"
        ? t.addImage
        : errorKind === "bad-type" || errorKind === "decode-failed"
          ? t.errorBadType
          : errorKind === "too-large"
            ? t.errorTooLarge
            : errorKind === "custom-range"
              ? t.customRange
              : errorKind === "export-failed"
                ? t.exportFailed
                : t.sampleFailed
      : state === "working"
        ? t.decoding
        : effSize >= MIN_CUSTOM
          ? answerText
          : t.addImage;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const preview = previewRef.current;
    const source = bitmapRef.current;
    if (!canvas || !preview || !source || !dims || !circle) return;
    const cssWidth = canvas.getBoundingClientRect().width || canvas.clientWidth || 480;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const S = Math.max(360, Math.min(1024, Math.round(cssWidth * dpr)));
    if (canvas.width !== S || canvas.height !== S) {
      canvas.width = S;
      canvas.height = S;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const k = Math.min(S / dims.w, S / dims.h);
    const dw = dims.w * k;
    const dh = dims.h * k;
    const dx = (S - dw) / 2;
    const dy = (S - dh) / 2;
    ctx.clearRect(0, 0, S, S);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(preview, 0, 0, preview.width, preview.height, dx, dy, dw, dh);
    const cx = dx + circle.cx * k;
    const cy = dy + circle.cy * k;
    const r = (circle.d / 2) * k;
    ctx.globalCompositeOperation = "destination-in";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    const b = borderPx * (S / effSize);
    if (b >= 0.5 && ringHex) {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, r - b / 2), 0, Math.PI * 2);
      ctx.lineWidth = b;
      ctx.strokeStyle = ringHex;
      ctx.stroke();
    }
  }, [dims, circle, borderPx, ringHex, effSize]);

  useEffect(() => {
    draw();
  }, [draw, state]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => draw());
    observer.observe(stage);
    return () => observer.disconnect();
  }, [draw]);

  /** Decode the visitor's file (EXIF orientation honoured), keep a
   * downscaled copy for smooth preview drags, and keep the full one for
   * the export. The visitor's size and border settings survive (P26). */
  const loadSource = useCallback(
    async (file: File, from?: "sample") => {
      if (loadingRef.current) return;
      const okType = ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type);
      if (!okType) {
        setErrorKind("bad-type");
        setState("error");
        if (from !== "sample") track("task_error", { reason: "bad-type" });
        return;
      }
      if (file.size > MAX_BYTES) {
        setErrorKind("too-large");
        setState("error");
        if (from !== "sample") track("task_error", { reason: "too-large" });
        return;
      }
      loadingRef.current = true;
      setErrorKind(null);
      setState("working");
      try {
        let source: Source;
        if (typeof createImageBitmap === "function") {
          source = await createImageBitmap(file, { imageOrientation: "from-image" });
        } else {
          const url = URL.createObjectURL(file);
          try {
            const image = new Image();
            image.src = url;
            await image.decode();
            source = image;
          } finally {
            URL.revokeObjectURL(url);
          }
        }
        const next = sourceSize(source);
        if (!next.w || !next.h) throw new Error("empty image");
        const previous = bitmapRef.current;
        if (previous && typeof ImageBitmap !== "undefined" && previous instanceof ImageBitmap) {
          previous.close();
        }
        bitmapRef.current = source;
        const scale = Math.min(1, 1400 / Math.max(next.w, next.h));
        const preview = document.createElement("canvas");
        preview.width = Math.max(1, Math.round(next.w * scale));
        preview.height = Math.max(1, Math.round(next.h * scale));
        const pctx = preview.getContext("2d");
        if (pctx) {
          pctx.imageSmoothingEnabled = true;
          pctx.imageSmoothingQuality = "high";
          pctx.drawImage(source, 0, 0, preview.width, preview.height);
        }
        previewRef.current = preview;
        setFileName(file.name);
        setDims(next);
        setCircle({ cx: next.w / 2, cy: next.h / 2, d: Math.min(next.w, next.h) });
        setState("ready");
        lastRunRef.current = null;
        track("image-loaded", { bytes: file.size, width: next.w, height: next.h });
      } catch {
        setErrorKind("decode-failed");
        setState("error");
        if (from !== "sample") track("task_error", { reason: "decode-failed" });
      } finally {
        loadingRef.current = false;
      }
    },
    [],
  );

  const loadSample = useCallback(async () => {
    if (!sampleSrc || loadingRef.current) return;
    try {
      const response = await fetch(sampleSrc);
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      const file = new File([blob], sampleName ?? "circle-crop-sample.jpg", {
        type: blob.type || "image/jpeg",
      });
      await loadSource(file, "sample");
      track("sample-press");
    } catch {
      setErrorKind("sample-failed");
      setState("error");
    }
  }, [sampleSrc, sampleName, loadSource]);

  useEffect(() => {
    const handler = () => void loadSample();
    window.addEventListener(SAMPLE_EVENT, handler);
    return () => window.removeEventListener(SAMPLE_EVENT, handler);
  }, [loadSample]);

  useEffect(() => {
    const handler = (event: ClipboardEvent) => {
      const file = event.clipboardData?.files?.[0];
      if (file) void loadSource(file);
    };
    window.addEventListener("paste", handler);
    return () => window.removeEventListener("paste", handler);
  }, [loadSource]);

  const startOver = useCallback(() => {
    const previous = bitmapRef.current;
    if (previous && typeof ImageBitmap !== "undefined" && previous instanceof ImageBitmap) {
      previous.close();
    }
    bitmapRef.current = null;
    previewRef.current = null;
    dragRef.current = null;
    lastRunRef.current = null;
    setFileName(null);
    setDims(null);
    setCircle(null);
    setErrorKind(null);
    setPendingPress(false);
    setState("idle");
    if (fileRef.current) fileRef.current.value = "";
  }, []);

  /** A press that lands while a file is still decoding is held and runs the
   * moment the decode lands, with the settings the visitor has now. */
  const [pendingPress, setPendingPress] = useState(false);

  useEffect(() => {
    if (!pendingPress) return;
    if (!ready || !dims || !circle) return;
    setPendingPress(false);
    void exportPng();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPress, ready, dims, circle, effSize, borderPx, ringHex, fileName]);

  const press = useCallback(() => {
    if (loadingRef.current) {
      setPendingPress(true);
      return;
    }
    if (ready) {
      void exportPng();
      return;
    }
    if (!dims) {
      setErrorKind("no-file");
      setState("error");
      fileRef.current?.focus();
      return;
    }
    setErrorKind("custom-range");
    setState("error");
    customRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, dims, effSize, borderPx, ringHex, circle, fileName]);

  async function exportPng() {
    const source = bitmapRef.current;
    if (!source || !dims || !circle || !ready) return;
    // The run starts at this accepted submission: one start here, then its
    // one final outcome below. Only a direct retry after a failure carries
    // retry; a fresh run after success is a new start without it.
    const retry = lastRunRef.current === "error";
    track("task_start", retry ? { retry: true } : {});
    try {
      const out = effSize;
      const canvas = document.createElement("canvas");
      canvas.width = out;
      canvas.height = out;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no 2d context");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.save();
      ctx.beginPath();
      ctx.arc(out / 2, out / 2, out / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(
        source,
        circle.cx - circle.d / 2,
        circle.cy - circle.d / 2,
        circle.d,
        circle.d,
        0,
        0,
        out,
        out,
      );
      ctx.restore();
      if (borderPx > 0 && ringHex) {
        ctx.beginPath();
        ctx.arc(out / 2, out / 2, Math.max(1, out / 2 - borderPx / 2), 0, Math.PI * 2);
        ctx.lineWidth = borderPx;
        ctx.strokeStyle = ringHex;
        ctx.stroke();
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("no blob");
      const stem = (fileName ?? "image").replace(/\.[^.]+$/, "") || "image";
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `${stem}-circle.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      setErrorKind(null);
      setState("result");
      lastRunRef.current = "ok";
      track("export", { format: "png", size: out });
      track("task_complete", { format: "png", size: out });
    } catch {
      setErrorKind("export-failed");
      setState("error");
      lastRunRef.current = "error";
      track("task_error", { reason: "export-failed" });
    }
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!dims || !circle) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { x0: event.clientX, y0: event.clientY, cx0: circle.cx, cy0: circle.cy };
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !dims || !canvas || !circle) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const k = Math.min(canvas.width / dims.w, canvas.height / dims.h);
    const perCss = canvas.width / rect.width / k;
    setCircle(
      clampCircle(
        {
          cx: drag.cx0 + (event.clientX - drag.x0) * perCss,
          cy: drag.cy0 + (event.clientY - drag.y0) * perCss,
          d: circle.d,
        },
        dims,
      ),
    );
  }

  function onPointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLCanvasElement>) {
    if (!dims || !circle) return;
    const step = Math.max(2, Math.min(dims.w, dims.h) * (event.shiftKey ? 0.1 : 0.02));
    let { cx, cy } = circle;
    if (event.key === "ArrowLeft") cx -= step;
    else if (event.key === "ArrowRight") cx += step;
    else if (event.key === "ArrowUp") cy -= step;
    else if (event.key === "ArrowDown") cy += step;
    else if (event.key === "Escape") {
      event.currentTarget.blur();
      return;
    } else return;
    event.preventDefault();
    setCircle(clampCircle({ cx, cy, d: circle.d }, dims));
  }

  function resetCircle() {
    if (!dims) return;
    setCircle({ cx: dims.w / 2, cy: dims.h / 2, d: Math.min(dims.w, dims.h) });
  }

  function onZoom(event: React.ChangeEvent<HTMLInputElement>) {
    if (!dims || !circle) return;
    const pct = Number.parseInt(event.target.value, 10);
    if (!Number.isFinite(pct)) return;
    const d = (Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pct)) / 100) * Math.min(dims.w, dims.h);
    setCircle(clampCircle({ cx: circle.cx, cy: circle.cy, d }, dims));
  }

  /** Offset X/Y: the circle's centre as −100..100 across the picture, 0
   * centred. The drag and these fields drive the same circle, so each
   * follows the other — the owner asked for both. */
  function setOffset(axis: "x" | "y", raw: string) {
    if (!dims || !circle) return;
    const value = Number.parseFloat(raw);
    if (!Number.isFinite(value)) return;
    const clamped = Math.max(-100, Math.min(100, value));
    const span = axis === "x" ? dims.w : dims.h;
    const at = ((clamped + 100) / 200) * span;
    setCircle(
      clampCircle(axis === "x" ? { ...circle, cx: at } : { ...circle, cy: at }, dims),
    );
  }

  const offsetReadout = (axis: "x" | "y"): number => {
    if (!dims || !circle) return 0;
    const at = axis === "x" ? circle.cx / dims.w : circle.cy / dims.h;
    return Math.round(at * 200 - 100);
  };

  return (
    <section
      className="ss-tool crop-shell"
      data-capability="circle-crop-tool"
      data-operation="tool-spec"
      data-state={state}
      data-shipsite-manual-tasks=""
      data-task-reason={state === "error" ? errorKind ?? undefined : undefined}
      aria-label={t.toolLabel}
    >
      <div className="ss-tool-body">
        <div
          className="ss-tool-part"
          data-phase={!dims ? "upload" : undefined}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            const file = event.dataTransfer?.files?.[0];
            if (file) void loadSource(file);
          }}
        >
          {!dims ? (
            <Dropzone
              over={over}
              choose={<span>{t.chooseImage}</span>}
              file={
                <input
                  ref={fileRef}
                  id="crop-file"
                  className="ss-file-input"
                  type="file"
                  accept={ACCEPT}
                  data-tool-input="image"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void loadSource(file);
                  }}
                />
              }
            >
              <span className="crop-file-name">{t.dropHint}</span>
              <span className="crop-file-hint">{t.fileTypeHint}</span>
            </Dropzone>
          ) : (
            <label className="crop-filebar">
              <input
                ref={fileRef}
                id="crop-file"
                className="ss-file-input"
                type="file"
                accept={ACCEPT}
                data-tool-input="image"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void loadSource(file);
                }}
              />
              <span className="crop-filebar-name">{fileName}</span>
              <span className="crop-filebar-replace">{t.replaceImage}</span>
            </label>
          )}
        </div>

        <div className="ss-tool-part">
          <Fields columns={2}>
            <Field label={t.exportSize} htmlFor="crop-size">
              <div className="cc-size-row">
                <span className="ss-select-wrap">
                  <select
                    id="crop-size"
                    data-tool-input="size"
                    value={size}
                    onChange={(event) => setSize(event.target.value)}
                  >
                    {SIZE_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset} px
                      </option>
                    ))}
                    <option value="custom">{t.sizeCustom}</option>
                  </select>
                </span>
                <input
                  ref={customRef}
                  id="crop-custom"
                  className="cc-custom-size"
                  type="number"
                  inputMode="numeric"
                  min={MIN_CUSTOM}
                  max={MAX_CUSTOM}
                  step={1}
                  placeholder={t.sizePlaceholder}
                  aria-label={t.customSizeLabel}
                  data-tool-input="customSize"
                  value={customSize}
                  onChange={(event) => {
                    setCustomSize(event.target.value);
                    setSize("custom");
                  }}
                />
              </div>
            </Field>
            <Field label={t.borderToggle} htmlFor="crop-border">
              <span className="ss-select-wrap">
                <select
                  id="crop-border"
                  data-tool-input="border"
                  value={borderOn}
                  onChange={(event) => setBorderOn(event.target.value)}
                >
                  <option value="off">{t.borderOff}</option>
                  <option value="on">{t.borderOn}</option>
                </select>
              </span>
            </Field>
            {borderOn === "on" ? (
            <Field label={t.borderColor} htmlFor="crop-border-color">
              <span className="cc-color-row">
              <input
                id="crop-border-color"
                type="text"
                spellCheck={false}
                autoComplete="off"
                placeholder={t.borderPlaceholder}
                data-tool-input="borderColor"
                value={borderColor}
                onChange={(event) => setBorderColor(event.target.value)}
              />
              <span className="cc-border-value">
                <span
                  className="cc-swatch"
                  style={{ background: borderHex ?? "transparent" }}
                  aria-hidden="true"
                />
                {borderHex ? borderHex.toUpperCase() : ""}
              </span>
              </span>
            </Field>
            ) : null}
            {borderOn === "on" ? (
            <Field label={t.borderWidth} htmlFor="crop-border-width">
              <input
                id="crop-border-width"
                type="number"
                inputMode="numeric"
                min={1}
                max={20}
                step={1}
                data-tool-input="borderThickness"
                value={borderWidth}
                onChange={(event) => setBorderWidth(event.target.value)}
              />
            </Field>
            ) : null}
          </Fields>
          {!customValid ? (
            <p className="crop-error" role="alert">
              {t.customRange}
            </p>
          ) : null}
          {!borderValid ? (
            <p className="crop-error" role="alert">
              {t.borderColorBad}
            </p>
          ) : null}
        </div>

        {dims && circle ? (
          <div className="ss-tool-part crop-workbench">
            <div ref={stageRef} className="crop-stage" data-canvas-stage>
              <canvas
                ref={canvasRef}
                className="crop-canvas"
                tabIndex={0}
                role="img"
                aria-label={t.previewAria}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onDoubleClick={resetCircle}
                onKeyDown={onKeyDown}
              />
            </div>
            <div className="crop-zoom-row">
              <label htmlFor="crop-zoom">{t.circleSize}</label>
              <input
                id="crop-zoom"
                className="ss-slider"
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={1}
                value={Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoomPct))}
                onChange={onZoom}
                aria-valuetext={`${zoomPct}%`}
                data-tool-input="zoom"
              />
              <output className="crop-value" htmlFor="crop-zoom">
                {zoomPct}
                {t.zoomUnit}
              </output>
            </div>
            <div className="crop-offset-row">
              <label htmlFor="crop-offset-x">{t.offsetX}</label>
              <input
                id="crop-offset-x"
                className="cc-offset-input"
                type="number"
                inputMode="numeric"
                min={-100}
                max={100}
                step={1}
                data-tool-input="offsetX"
                value={offsetReadout("x")}
                onChange={(event) => setOffset("x", event.target.value)}
              />
              <label htmlFor="crop-offset-y">{t.offsetY}</label>
              <input
                id="crop-offset-y"
                className="cc-offset-input"
                type="number"
                inputMode="numeric"
                min={-100}
                max={100}
                step={1}
                data-tool-input="offsetY"
                value={offsetReadout("y")}
                onChange={(event) => setOffset("y", event.target.value)}
              />
            </div>
            <p className="crop-hint">{t.canvasHint}</p>
            {fileName ? (
              <p className="crop-caption">{formatMessage(t.resultReady, { name: fileName })}</p>
            ) : null}
          </div>
        ) : null}

        <div className="ss-tool-part crop-actions capability-actions">
          {dims ? (
            <PrimaryAction
              className="primary"
              onClick={press}
              aria-disabled={!ready}
            >
              {t.download}
            </PrimaryAction>
          ) : null}
          {dims ? (
            <button type="button" className="quiet-link" onClick={startOver}>
              {t.startOver}
            </button>
          ) : null}
        </div>

        <div className="crop-statusline">
          <p
            className="crop-status ss-status"
            data-tool-output
            data-state={state}
            role={state === "error" ? "alert" : "status"}
            aria-live={state === "error" ? undefined : "polite"}
          >
            {statusText}
          </p>
        </div>

        {/* The built-in sample is a demo, not a customer step: it keeps its
            own labelled strip at the foot of the card, apart from the
            choose-image and download actions, and pressing it leaves a
            verifiable output — the cropped circle in the preview above and
            the sample's own name in the file bar and readout. */}
        <div className="crop-example" role="group" aria-label={t.sampleBadge}>
          <span className="crop-example-badge">{t.sampleBadge}</span>
          <button
            type="button"
            className="quiet-link crop-sample-btn"
            data-shipsite-example
            onClick={() => void loadSample()}
          >
            {t.trySample}
          </button>
          <span className="crop-example-note">
            {fileName === sampleName ? t.sampleLoadedNote : t.sampleNote}
          </span>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useId, useRef, useState } from "react";

const PLACEHOLDER_TEXT = "חתימה כאן";

/**
 * A drawn signature, captured with the mouse, a finger, or a pen, and
 * exported as a PNG data URL on every stroke. Nothing is saved anywhere by
 * this component; the page that uses it decides what to do with the image.
 */
export default function SignaturePad({
  id,
  value,
  onChange,
  error,
  disabled = false,
}: {
  /** Lets a form move the focus here when the signature is missing. */
  id?: string;
  /** The current signature as a PNG data URL, or null when empty. */
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  error?: string;
  disabled?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const hasInkRef = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const describedById = useId();
  const errorId = `${describedById}-error`;

  // Drawn once, at the size the canvas actually renders at, so lines stay
  // crisp on a phone screen too.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 140;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    // Returning from the summary remounts the pad. The saved drawing is put back.
    if (value) {
      const image = new Image();
      image.onload = () => {
        context.clearRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
      };
      image.src = value;
      hasInkRef.current = true;
      setHasInk(true);
      return;
    }
    drawPlaceholder(context, width, height);
    // The first paint uses the signature that was already on the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A signature cleared from outside (for example a form reset) clears the
  // canvas here too, so the drawing and the stored value never disagree.
  useEffect(() => {
    if (value !== null) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.width / ratio;
    const height = canvas.height / ratio;
    context.clearRect(0, 0, width, height);
    drawPlaceholder(context, width, height);
    hasInkRef.current = false;
    setHasInk(false);
  }, [value]);

  function pointFromEvent(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function startStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    canvas.setPointerCapture(event.pointerId);
    if (!hasInkRef.current) {
      const ratio = window.devicePixelRatio || 1;
      context.clearRect(0, 0, canvas.width / ratio, canvas.height / ratio);
    }
    drawingRef.current = true;
    lastPointRef.current = pointFromEvent(event);
  }

  function continueStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    const last = lastPointRef.current;
    if (!canvas || !context || !last) return;
    const point = pointFromEvent(event);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 2.4;
    context.strokeStyle = "#1e1b4b";
    context.beginPath();
    context.moveTo(last.x, last.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    lastPointRef.current = point;
    if (!hasInkRef.current) {
      hasInkRef.current = true;
      setHasInk(true);
    }
  }

  function endStroke() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas || !hasInkRef.current) return;
    onChange(canvas.toDataURL("image/png"));
  }

  function clear() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.width / ratio;
    const height = canvas.height / ratio;
    context.clearRect(0, 0, width, height);
    drawPlaceholder(context, width, height);
    hasInkRef.current = false;
    setHasInk(false);
    onChange(null);
  }

  return (
    <div
      id={id}
      tabIndex={-1}
      role="group"
      aria-labelledby={`${describedById}-label`}
      aria-describedby={error ? errorId : undefined}
      className="text-right"
    >
      <p id={`${describedById}-label`} className="mb-1.5 text-sm font-semibold text-slate-800">
        חתימה <span aria-hidden="true">*</span>
        <span className="sr-only"> (חובה)</span>
      </p>
      <div
        className={`overflow-hidden rounded-xl border bg-white ${
          error ? "border-rose-400" : "border-slate-300"
        }`}
      >
        <canvas
          ref={canvasRef}
          className="block h-36 w-full touch-none"
          style={{ touchAction: "none" }}
          aria-describedby={error ? errorId : `${describedById}-hint`}
          onPointerDown={startStroke}
          onPointerMove={continueStroke}
          onPointerUp={endStroke}
          onPointerLeave={endStroke}
          onPointerCancel={endStroke}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p id={`${describedById}-hint`} className="text-xs text-slate-500">
          חותמים עם העכבר או עם האצבע. מי שלא יכול לחתום כאן מוזמן לפנות אלינו בטלפון או באימייל, בפרטי הקשר בתחתית העמוד.
        </p>
        <button
          type="button"
          onClick={clear}
          disabled={!hasInk}
          className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold text-violet-800 underline underline-offset-2 disabled:opacity-40 disabled:no-underline"
        >
          ניקוי חתימה
        </button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-2 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function drawPlaceholder(context: CanvasRenderingContext2D, width: number, height: number) {
  context.save();
  context.strokeStyle = "#cbd5e1";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(16, height - 28);
  context.lineTo(width - 16, height - 28);
  context.stroke();
  context.fillStyle = "#94a3b8";
  context.font = "14px sans-serif";
  context.textAlign = "center";
  context.fillText(PLACEHOLDER_TEXT, width / 2, height - 12);
  context.restore();
}

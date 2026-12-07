import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  GripHorizontal,
  Minus,
  Pin,
  Undo2,
  X,
} from 'lucide-react';
import { DisplaySnapshot } from '../engine/displayEngine';
import { KirbyCompanion } from './KirbyCompanion';

export type CanvasToolMode = 'PEN' | 'NOTE' | 'ERASER';

export interface NoteStamp {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
}

interface StrokeRecord {
  color: string;
  width: number;
  isEraser: boolean;
  points: Array<{ x: number; y: number }>;
}

interface SecondaryDisplayWindowProps {
  snapshot: DisplaySnapshot;
  activeTool: CanvasToolMode;
  inkColor: string;
  noteDraft: string;
  clearSignal: number;
  onDragDelta: (dx: number, dy: number) => void;
  onDragFinish: () => void;
  onResizeDelta: (dw: number, dh: number) => void;
  onDock: () => void;
  onSlideOut: () => void;
  onSlideIn: () => void;
  onDismissIsolated: () => void;
}

export const SecondaryDisplayWindow: React.FC<SecondaryDisplayWindowProps> = ({
  snapshot,
  activeTool,
  inkColor,
  noteDraft,
  clearSignal,
  onDragDelta,
  onDragFinish,
  onResizeDelta,
  onDock,
  onSlideOut,
  onSlideIn,
  onDismissIsolated,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<StrokeRecord[]>([]);
  const activeStrokeRef = useRef<StrokeRecord | null>(null);

  const [notes, setNotes] = useState<NoteStamp[]>([
    {
      id: 'initial-note',
      x: 18,
      y: 22,
      text: 'Draw or click to write notes here',
      color: '#2563EB',
    },
  ]);
  const [strokeCount, setStrokeCount] = useState(0);
  const [isDraggingWindow, setIsDraggingWindow] = useState(false);
  const [isResizingWindow, setIsResizingWindow] = useState(false);

  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const resizeOriginRef = useRef<{ x: number; y: number } | null>(null);

  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle notebook dot matrix on the interactive secondary display
    ctx.fillStyle = '#CBD5E1';
    for (let x = 16; x < canvas.width; x += 20) {
      for (let y = 16; y < canvas.height; y += 20) {
        ctx.fillRect(x, y, 1.25, 1.25);
      }
    }

    const allStrokes = activeStrokeRef.current
      ? [...strokesRef.current, activeStrokeRef.current]
      : strokesRef.current;

    for (const stroke of allStrokes) {
      if (stroke.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = stroke.width;
      ctx.strokeStyle = stroke.isEraser ? '#FFFFFF' : stroke.color;

      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        const prev = stroke.points[i - 1];
        const curr = stroke.points[i];
        const midX = (prev.x + curr.x) / 2;
        const midY = (prev.y + curr.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      }
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (clearSignal > 0) {
      strokesRef.current = [];
      activeStrokeRef.current = null;
      setNotes([]);
      setStrokeCount(0);
      redrawCanvas();
    }
  }, [clearSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const targetW = Math.max(180, Math.round(snapshot.bounds.width));
    const targetH = Math.max(120, Math.round(snapshot.bounds.height - 40));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      redrawCanvas();
    }
  }, [snapshot.bounds.width, snapshot.bounds.height]);

  useEffect(() => {
    redrawCanvas();
  }, []);

  // Global window pointer listeners for smooth drag & resize
  useEffect(() => {
    if (!isDraggingWindow && !isResizingWindow) return;

    const handleMove = (e: PointerEvent) => {
      if (isDraggingWindow && dragOriginRef.current) {
        const dx = e.clientX - dragOriginRef.current.x;
        const dy = e.clientY - dragOriginRef.current.y;
        dragOriginRef.current = { x: e.clientX, y: e.clientY };
        onDragDelta(dx, dy);
      } else if (isResizingWindow && resizeOriginRef.current) {
        const dw = e.clientX - resizeOriginRef.current.x;
        const dh = e.clientY - resizeOriginRef.current.y;
        resizeOriginRef.current = { x: e.clientX, y: e.clientY };
        onResizeDelta(dw, dh);
      }
    };

    const handleUp = () => {
      if (isDraggingWindow) {
        setIsDraggingWindow(false);
        dragOriginRef.current = null;
        onDragFinish();
      }
      if (isResizingWindow) {
        setIsResizingWindow(false);
        resizeOriginRef.current = null;
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [isDraggingWindow, isResizingWindow, onDragDelta, onDragFinish, onResizeDelta]);

  if (snapshot.mode === 'DISMISSED') {
    return null;
  }

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    if (snapshot.mode === 'OFF_SCREEN') {
      onSlideIn();
      return;
    }

    const pt = getLocalPoint(e);
    if (activeTool === 'NOTE') {
      const label = noteDraft.trim() || 'Display note';
      setNotes((prev) => [
        ...prev,
        {
          id: `note-${Date.now()}`,
          x: Math.max(8, Math.min(pt.x - 10, snapshot.bounds.width - 130)),
          y: Math.max(8, Math.min(pt.y - 10, snapshot.bounds.height - 76)),
          text: label,
          color: inkColor,
        },
      ]);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    activeStrokeRef.current = {
      color: inkColor,
      width: activeTool === 'ERASER' ? 18 : 3,
      isEraser: activeTool === 'ERASER',
      points: [pt],
    };
    redrawCanvas();
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    e.stopPropagation();
    const pt = getLocalPoint(e);
    activeStrokeRef.current.points.push(pt);
    redrawCanvas();
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    e.stopPropagation();
    strokesRef.current.push(activeStrokeRef.current);
    activeStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
  };

  const handleUndo = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (strokesRef.current.length > 0) {
      strokesRef.current.pop();
      setStrokeCount(strokesRef.current.length);
      redrawCanvas();
    } else if (notes.length > 0) {
      setNotes((prev) => prev.slice(0, -1));
    }
  };

  const isOffScreen = snapshot.mode === 'OFF_SCREEN';
  const smoothTransform = !isDraggingWindow && !isResizingWindow;

  return (
    <div
      style={{
        transform: `translate3d(${snapshot.bounds.x}px, ${snapshot.bounds.y}px, 0)`,
        width: `${snapshot.bounds.width}px`,
        height: `${snapshot.bounds.height}px`,
        opacity: snapshot.opacity,
        transition: smoothTransform
          ? 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease'
          : 'none',
      }}
      className="absolute top-0 left-0 z-20 flex flex-col rounded-xl bg-white border border-slate-300 shadow-2xl overflow-hidden select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Off-screen pull tab overlay so user can smoothly retrieve the display */}
      {isOffScreen && (
        <button
          type="button"
          onClick={onSlideIn}
          title="Slide Secondary Display On-Screen"
          className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/90 hover:bg-blue-600 text-white transition-colors cursor-pointer"
        >
          {snapshot.dockEdge === 'RIGHT' && <ChevronLeft className="w-5 h-5 mr-auto ml-0.5" />}
          {snapshot.dockEdge === 'LEFT' && <ChevronRight className="w-5 h-5 ml-auto mr-0.5" />}
          {snapshot.dockEdge === 'BOTTOM' && <ChevronUp className="w-5 h-5 mb-auto mt-0.5" />}
        </button>
      )}

      {/* Draggable Title Bar */}
      <div
        onPointerDown={(e) => {
          e.stopPropagation();
          if (isOffScreen) {
            onSlideIn();
            return;
          }
          setIsDraggingWindow(true);
          dragOriginRef.current = { x: e.clientX, y: e.clientY };
        }}
        className="h-10 shrink-0 px-3 bg-slate-900 text-white flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-xs font-medium tracking-tight truncate">
            Secondary Display
          </span>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
            {Math.round(snapshot.bounds.width)}×{Math.round(snapshot.bounds.height)}
          </span>
        </div>

        <div
          className="flex items-center gap-0.5 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={handleUndo}
            title="Undo stroke"
            className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDock}
            title="Dock to edge"
            className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onSlideOut}
            title="Slide off-screen"
            className="p-1.5 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDismissIsolated}
            title="Dismiss isolated secondary display"
            className="p-1.5 rounded hover:bg-rose-600/90 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Canvas Surface */}
      <div className="relative flex-1 bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className={`block w-full h-full touch-none ${
            activeTool === 'NOTE'
              ? 'cursor-text'
              : activeTool === 'ERASER'
                ? 'cursor-cell'
                : 'cursor-crosshair'
          }`}
        />

        {/* Stamped Text Notes */}
        {notes.map((note) => (
          <div
            key={note.id}
            style={{ left: `${note.x}px`, top: `${note.y}px` }}
            className="absolute max-w-[180px] px-2.5 py-1.5 rounded-md bg-white/95 border border-slate-200 shadow-sm text-xs text-slate-800 leading-snug pointer-events-none"
          >
            <span
              className="block text-[10px] font-medium mb-0.5"
              style={{ color: note.color }}
            >
              Note
            </span>
            {note.text}
          </div>
        ))}

        {/* Kirby Riding Inside Secondary Display During Ride-In Choreography */}
        {snapshot.companionRidingWindow && (
          <div className="absolute inset-0 bg-slate-900/10 flex flex-col items-center justify-center pointer-events-none">
            <div className="flex flex-col items-center gap-1.5 bg-white/95 px-4 py-3 rounded-xl border border-slate-200 shadow-md">
              <KirbyCompanion size={52} isRiding />
              <span className="text-xs font-medium text-slate-800">
                Kirby riding in on display
              </span>
            </div>
          </div>
        )}

        {/* Quiet Canvas Footer Readout */}
        <div className="absolute bottom-1.5 left-2.5 text-[11px] font-mono text-slate-400 tabular-nums pointer-events-none">
          {strokeCount} strokes · {notes.length} notes
        </div>

        {/* Bottom-Right Resize Grip */}
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            setIsResizingWindow(true);
            resizeOriginRef.current = { x: e.clientX, y: e.clientY };
          }}
          title="Drag to resize simulated secondary display"
          className="absolute bottom-0 right-0 w-7 h-7 flex items-end justify-end p-1.5 cursor-nwse-resize group"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            className="text-slate-400 group-hover:text-blue-600 transition-colors"
          >
            <path
              d="M11 1L1 11M11 5.5L5.5 11M11 10L10 11"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};

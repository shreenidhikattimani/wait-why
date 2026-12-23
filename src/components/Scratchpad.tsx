import { useEffect, useRef, useState, type PointerEvent } from 'react';

type PenTool = 'ink' | 'blue' | 'yellow' | 'green' | 'eraser';

interface Stroke {
  tool: PenTool;
  points: Array<{ x: number; y: number }>;
}

const TOOL_META: Array<{ id: PenTool; label: string; color: string }> = [
  { id: 'ink', label: 'Ink', color: '#1D2433' },
  { id: 'blue', label: 'Blue', color: '#2447D8' },
  { id: 'yellow', label: 'Highlight', color: '#FFE45C' },
  { id: 'green', label: 'Green', color: '#0E8A6A' },
  { id: 'eraser', label: 'Eraser', color: '#FFFFFF' },
];

/**
 * Original freehand whiteboard scratchpad for working out rough math with finger or mouse.
 * Pure HTML5 Canvas, zero APIs, Retina-sharp, touch-action: none to prevent page scroll.
 */
export function Scratchpad({ title = 'Scratchpad' }: { title?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [tool, setTool] = useState<PenTool>('blue');
  const [strokeCount, setStrokeCount] = useState(0);

  const redraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Subtle ruled paper lines
    ctx.strokeStyle = '#EEF1F8';
    ctx.lineWidth = 1;
    for (let y = 28; y < height; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const drawOne = (s: Stroke) => {
      if (s.points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (s.tool === 'eraser') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 18;
      } else if (s.tool === 'yellow') {
        ctx.strokeStyle = 'rgba(255, 228, 92, 0.55)';
        ctx.lineWidth = 16;
      } else {
        ctx.strokeStyle =
          s.tool === 'blue' ? '#2447D8' : s.tool === 'green' ? '#0E8A6A' : '#1D2433';
        ctx.lineWidth = 3;
      }
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0].x + 0.1, s.points[0].y + 0.1);
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const s of strokesRef.current) drawOne(s);
    if (activeStrokeRef.current) drawOne(activeStrokeRef.current);
  };

  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      redraw();
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const getPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activeStrokeRef.current = { tool, points: [getPoint(e)] };
    redraw();
  };

  const handleMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(getPoint(e));
    redraw();
  };

  const handleUp = () => {
    if (!activeStrokeRef.current) return;
    strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
    activeStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    redraw();
  };

  const handleUndo = () => {
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    redraw();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    redraw();
  };

  return (
    <section className="scratchpad" aria-label={title}>
      <div className="scratchpad__bar">
        <div className="scratchpad__tools" role="group" aria-label="Pen colors">
          {TOOL_META.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pen-btn ${tool === t.id ? 'is-active' : ''}`}
              aria-pressed={tool === t.id}
              aria-label={t.label}
              onClick={() => setTool(t.id)}
            >
              <span
                className="pen-dot"
                style={{
                  backgroundColor: t.color,
                  borderColor: t.id === 'eraser' ? '#1D2433' : 'transparent',
                }}
              />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="scratchpad__actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={strokeCount === 0}
            onClick={handleUndo}
          >
            Undo
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={strokeCount === 0}
            onClick={handleClear}
          >
            Clear
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="scratchpad__canvas"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      />
      <p className="muted-note">Draw rough steps with finger, stylus, or mouse — stays on this device.</p>
    </section>
  );
}

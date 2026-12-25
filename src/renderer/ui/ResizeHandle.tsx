// Vertical drag handle for resizable panels (mouse, touch and keyboard).
import { useRef } from 'react';

interface Props { label: string; width: number; min: number; max: number; side: 'left' | 'right'; onChange: (w: number) => void }

export function ResizeHandle({ label, width, min, max, side, onChange }: Props) {
  const start = useRef<{ x: number; w: number } | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v)));
  return (
    <div
      className={'resize-handle ' + side}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); start.current = { x: e.clientX, w: width }; }}
      onPointerMove={(e) => {
        if (!start.current) return;
        const dx = e.clientX - start.current.x;
        onChange(clamp(side === 'right' ? start.current.w + dx : start.current.w - dx));
      }}
      onPointerUp={() => { start.current = null; }}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 40 : 16;
        if (e.key === 'ArrowLeft') { e.preventDefault(); onChange(clamp(width + (side === 'right' ? -step : step))); }
        if (e.key === 'ArrowRight') { e.preventDefault(); onChange(clamp(width + (side === 'right' ? step : -step))); }
      }}
    />
  );
}

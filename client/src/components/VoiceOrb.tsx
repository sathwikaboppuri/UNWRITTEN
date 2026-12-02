import { useEffect, useRef } from 'react';

interface VoiceOrbProps {
  mode: 'idle' | 'listening' | 'speaking' | 'thinking';
  level?: number;
  size?: number;
}

export function VoiceOrb({ mode, level = 0, size = 180 }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(level);
  const modeRef = useRef(mode);

  levelRef.current = level;
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let rafId = 0;
    let phase = 0;

    const render = () => {
      const m = modeRef.current;
      const lvl = levelRef.current;
      const speed = m === 'listening' ? 0.065 : m === 'speaking' ? 0.055 : m === 'thinking' ? 0.08 : 0.018;
      phase += speed;

      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const baseRadius = size * 0.28;

      const dynamicAmp =
        m === 'listening'
          ? 6 + lvl * 18
          : m === 'speaking'
            ? 8 + Math.abs(Math.sin(phase * 1.9)) * 11
            : m === 'thinking'
              ? 6 + Math.sin(phase * 2.5) * 4
              : 2.5;

      // Ambient outer glow
      const glow = ctx.createRadialGradient(cx, cy, baseRadius * 0.2, cx, cy, size * 0.48);
      if (m === 'listening') {
        glow.addColorStop(0, 'rgba(56, 189, 248, 0.38)');
        glow.addColorStop(0.55, 'rgba(139, 92, 246, 0.20)');
        glow.addColorStop(1, 'rgba(6, 9, 19, 0)');
      } else if (m === 'speaking') {
        glow.addColorStop(0, 'rgba(167, 139, 250, 0.40)');
        glow.addColorStop(0.55, 'rgba(59, 130, 246, 0.20)');
        glow.addColorStop(1, 'rgba(6, 9, 19, 0)');
      } else {
        glow.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
        glow.addColorStop(0.65, 'rgba(56, 189, 248, 0.08)');
        glow.addColorStop(1, 'rgba(6, 9, 19, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
      ctx.fill();

      // Three harmonic wave rings
      const rings = [
        { color: 'rgba(167, 139, 250, 0.85)', freq: 4, offset: 0, width: 2 },
        { color: 'rgba(56, 189, 248, 0.78)', freq: 5, offset: 1.7, width: 1.6 },
        { color: 'rgba(224, 231, 255, 0.35)', freq: 3, offset: 3.1, width: 1.1 },
      ];

      rings.forEach((ring, rIdx) => {
        ctx.beginPath();
        const points = 96;
        for (let i = 0; i <= points; i++) {
          const theta = (i / points) * Math.PI * 2;
          const wave =
            Math.sin(theta * ring.freq + phase * (1 + rIdx * 0.35) + ring.offset) *
            dynamicAmp *
            (0.65 + 0.35 * Math.cos(theta * 2 - phase));
          const r = baseRadius + wave;
          const x = cx + Math.cos(theta) * r;
          const y = cy + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.width;
        ctx.stroke();
      });

      // Inner core sphere
      const coreGrad = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, baseRadius * 0.78);
      coreGrad.addColorStop(0, 'rgba(224, 231, 255, 0.35)');
      coreGrad.addColorStop(0.5, 'rgba(139, 92, 246, 0.32)');
      coreGrad.addColorStop(1, 'rgba(15, 23, 42, 0.85)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 0.78, 0, Math.PI * 2);
      ctx.fill();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [size]);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        aria-hidden="true"
      />
    </div>
  );
}

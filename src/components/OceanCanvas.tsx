"use client";

import { useEffect, useRef } from "react";

interface Mote {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

/**
 * Renders ultra-subtle natural suspended marine plankton motes and soft
 * underwater caustic shimmer over the HD ocean video backdrop.
 */
export function OceanCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phoneQuery = window.matchMedia("(max-width: 767px)");
    const shouldStatic = () => motionQuery.matches || phoneQuery.matches;
    let animId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const motes: Mote[] = Array.from({ length: 42 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 0.6 + Math.random() * 1.2,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -0.06 - Math.random() * 0.16,
      alpha: 0.12 + Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
    }));

    const drawFrame = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      // Soft natural caustic glow near surface (wide, feathered radial bloom)
      const driftX = Math.sin(time * 0.00025) * (width * 0.05);
      const surfaceGlow = ctx.createRadialGradient(
        width * 0.55 + driftX,
        height * 0.05,
        10,
        width * 0.55 + driftX,
        height * 0.12,
        Math.max(width, height) * 0.55
      );
      surfaceGlow.addColorStop(0, "rgba(120, 244, 255, 0.12)");
      surfaceGlow.addColorStop(0.45, "rgba(24, 196, 212, 0.045)");
      surfaceGlow.addColorStop(1, "rgba(3, 14, 28, 0)");
      ctx.fillStyle = surfaceGlow;
      ctx.fillRect(0, 0, width, height);

      // Subtle suspended marine plankton dust motes (skipped on phones/reduced motion)
      if (!shouldStatic()) {
        for (const m of motes) {
          m.x += m.vx + Math.sin(time * 0.0008 + m.phase) * 0.06;
          m.y += m.vy;
          m.phase += 0.014;
          if (m.y < -8) {
            m.y = height + 8;
            m.x = Math.random() * width;
          }
          if (m.x < -8) m.x = width + 8;
          if (m.x > width + 8) m.x = -8;

          const a = m.alpha * (0.65 + 0.35 * Math.sin(m.phase));
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(190, 248, 255, ${a.toFixed(3)})`;
          ctx.fill();
        }

        animId = window.requestAnimationFrame(drawFrame);
      }
    };

    if (shouldStatic()) {
      drawFrame(0);
    } else {
      animId = window.requestAnimationFrame(drawFrame);
    }

    return () => {
      window.removeEventListener("resize", resize);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

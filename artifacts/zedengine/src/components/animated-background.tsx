import { useRef, useEffect } from "react";

const LOOP_MS = 24_000;

interface LayerDef {
  speed: number;
  offset: number;
  spacing: number;
  alpha: number;
}

const LAYERS: LayerDef[] = [
  { speed: 0.18, offset: 0.00, spacing: 4,  alpha: 0.055 },
  { speed: 0.10, offset: 0.35, spacing: 10, alpha: 0.035 },
  { speed: 0.28, offset: 0.68, spacing: 20, alpha: 0.022 },
  { speed: 0.07, offset: 0.15, spacing: 36, alpha: 0.012 },
];

interface TriDef {
  cx: number; cy: number; r: number; phase: number; rot: number;
}

const TRIS: TriDef[] = [
  { cx: 0.10, cy: 0.18, r: 0.24, phase: 0.00, rot:  0.8 },
  { cx: 0.88, cy: 0.28, r: 0.20, phase: 0.28, rot: -0.55 },
  { cx: 0.52, cy: 0.80, r: 0.22, phase: 0.55, rot:  0.65 },
  { cx: 0.80, cy: 0.68, r: 0.14, phase: 0.12, rot: -0.9 },
  { cx: 0.22, cy: 0.62, r: 0.16, phase: 0.72, rot:  0.45 },
  { cx: 0.65, cy: 0.12, r: 0.12, phase: 0.40, rot: -0.70 },
];

export function AnimatedBackground() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    let raf: number;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    function drawLayers(phase: number) {
      const { width: W, height: H } = canvas;
      for (const L of LAYERS) {
        const yOff = ((phase * L.speed + L.offset) % 1) * H;
        const count = Math.ceil(H / L.spacing) + 2;
        ctx.strokeStyle = `rgba(65, 110, 230, ${L.alpha})`;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const y = (yOff + i * L.spacing) % H;
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
        }
        ctx.stroke();
      }
    }

    function drawTri(cx: number, cy: number, r: number, angle: number, alpha: number) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = `rgba(110, 170, 255, ${alpha})`;
      ctx.beginPath();
      for (let v = 0; v < 3; v++) {
        const a = (v / 3) * Math.PI * 2 - Math.PI / 6;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        v === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.lineWidth = 0.35;
      ctx.strokeStyle = `rgba(110, 170, 255, ${alpha * 0.45})`;
      for (let v = 0; v < 3; v++) {
        const a = (v / 3) * Math.PI * 2 - Math.PI / 6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();
    }

    function frame(ts: number) {
      const phase = (ts % LOOP_MS) / LOOP_MS;
      const { width: W, height: H } = canvas;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#040410";
      ctx.fillRect(0, 0, W, H);

      drawLayers(phase);

      const S = Math.min(W, H);
      for (const t of TRIS) {
        const p = (phase + t.phase) % 1;
        const alpha = Math.max(0.006, 0.022 + Math.sin(p * Math.PI * 2) * 0.014);
        drawTri(t.cx * W, t.cy * H, t.r * S, p * Math.PI * 2 * t.rot, alpha);
      }

      const pulse = 0.5 + Math.sin(phase * Math.PI * 2) * 0.35;
      const grd = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, W * 0.52);
      grd.addColorStop(0, `rgba(38, 58, 185, ${0.09 * pulse})`);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);

      const scanY = ((phase * 0.38) % 1) * H * 1.3 - H * 0.15;
      const sg = ctx.createLinearGradient(0, scanY - 28, 0, scanY + 28);
      sg.addColorStop(0, "rgba(55, 115, 255, 0)");
      sg.addColorStop(0.5, "rgba(55, 115, 255, 0.032)");
      sg.addColorStop(1, "rgba(55, 115, 255, 0)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, scanY - 28, W, 56);

      const vig = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.78);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(0,0,0,0.58)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);

  return <canvas ref={ref} className="fixed inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }} />;
}

"use client";
// Animated tab icon. The static icon (app/favicon.ico) is the black MM Miles "M" on a white rounded
// tile, so it reads on light and dark tab bars. Browsers don't animate GIF/SVG tab icons (only
// Firefox does), so this draws the frames itself: a soft lavender shine sweeps across the "M" when
// the page opens, again every few seconds while the tab is open, and when you come back to the tab.
// Between sweeps nothing runs. Reduced-motion users keep the still icon.
import { useEffect } from "react";

const SIZE = 64;
const MARK = "/brand/favicon-mark.png"; // the black "M", transparent, square
const SWEEP_MS = 1100;
const FRAME_MS = 50;
const EVERY_MS = 7000;

export default function FaviconMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    const shine = document.createElement("canvas");
    shine.width = shine.height = SIZE;
    const sctx = shine.getContext("2d");
    if (!ctx || !sctx) return;

    let timer = 0;
    let loop = 0;
    let stopped = false;
    const img = new Image();

    const setIcon = (url) => {
      document.querySelectorAll('link[rel~="icon"]').forEach((l) => {
        l.href = url;
      });
    };

    // One frame: white tile, black "M", and the shine band at position t (0..1) painted only on the "M"
    const draw = (t) => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = "#ffffff";
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(0, 0, SIZE, SIZE, 15);
        ctx.fill();
      } else {
        ctx.fillRect(0, 0, SIZE, SIZE);
      }
      const pad = 8;
      ctx.drawImage(img, pad, pad, SIZE - pad * 2, SIZE - pad * 2);

      if (t !== null) {
        sctx.clearRect(0, 0, SIZE, SIZE);
        sctx.globalCompositeOperation = "source-over";
        sctx.drawImage(img, pad, pad, SIZE - pad * 2, SIZE - pad * 2);
        sctx.globalCompositeOperation = "source-in";
        const x = -SIZE + t * SIZE * 3; // the band travels from off the left to off the right
        const g = sctx.createLinearGradient(x, 0, x + SIZE * 0.9, SIZE * 0.6);
        g.addColorStop(0, "rgba(197, 181, 238, 0)");
        g.addColorStop(0.45, "rgba(197, 181, 238, 0.95)");
        g.addColorStop(0.55, "rgba(238, 232, 252, 1)");
        g.addColorStop(1, "rgba(197, 181, 238, 0)");
        sctx.fillStyle = g;
        sctx.fillRect(0, 0, SIZE, SIZE);
        ctx.drawImage(shine, 0, 0);
      }
      setIcon(canvas.toDataURL("image/png"));
    };

    const sweep = () => {
      clearTimeout(timer);
      const start = performance.now();
      const step = () => {
        if (stopped) return;
        const t = Math.min(1, (performance.now() - start) / SWEEP_MS);
        const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        draw(t < 1 ? eased : null);
        if (t < 1) timer = setTimeout(step, FRAME_MS);
      };
      step();
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") sweep();
    };

    img.onload = () => {
      if (stopped) return;
      sweep();
      loop = setInterval(() => document.visibilityState === "visible" && sweep(), EVERY_MS);
      document.addEventListener("visibilitychange", onVisible);
    };
    img.src = MARK;

    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(loop);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}

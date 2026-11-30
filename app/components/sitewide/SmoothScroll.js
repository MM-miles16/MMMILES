"use client";
// Apple-style smooth scrolling for mouse wheels and trackpads on computers (user, 2026-11-26:
// "a smooth movement like apple phones scrolling"). Each wheel notch moves a target, and the page
// glides towards it a little every frame and eases to a stop, instead of jumping a notch at a time.
//  - phones and tablets (touch) keep their own scrolling, which already glides
//  - anything that scrolls inside its own box keeps its normal scrolling (the chat, the calendar,
//    the booking card, lists in pop-ups); sideways scrolling (carousels) and pinch-zoom are untouched
//  - the keyboard, dragging the scrollbar, links and scrollIntoView take over at once
//  - off when the system asks for reduced motion
import { useEffect } from "react";

const EASE = 0.1; // share of the remaining distance covered each frame: lower glides longer
const LINE = 40; // px per line, for wheels that report lines (Firefox)

// Does something under the pointer scroll first in this direction?
function innerScroller(start, dy) {
  for (let n = start; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    if (n.nodeType !== 1) continue;
    const oy = getComputedStyle(n).overflowY;
    if ((oy === "auto" || oy === "scroll" || oy === "overlay") && n.scrollHeight > n.clientHeight + 1) {
      const more = dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0;
      if (more) return true;
    }
  }
  return false;
}

export default function SmoothScroll() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return undefined;

    const root = document.scrollingElement || document.documentElement;
    let target = root.scrollTop;
    let current = root.scrollTop;
    let raf = 0;
    let gliding = false;

    const maxTop = () => root.scrollHeight - root.clientHeight;

    const finish = () => {
      gliding = false;
      raf = 0;
      document.documentElement.style.removeProperty("scroll-behavior"); // back to the CSS smooth links
    };

    const frame = () => {
      current += (target - current) * EASE;
      if (Math.abs(target - current) < 0.5) current = target;
      root.scrollTop = current;
      if (current === target) finish();
      else raf = requestAnimationFrame(frame);
    };

    const onWheel = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey) return; // pinch / browser zoom
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // sideways: carousels
      const html = getComputedStyle(document.documentElement).overflowY;
      const body = getComputedStyle(document.body).overflowY;
      if (html === "hidden" || body === "hidden") return; // a pop-up has locked the page
      if (innerScroller(e.target, e.deltaY)) return;

      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= LINE;
      else if (e.deltaMode === 2) dy *= root.clientHeight;
      e.preventDefault();

      if (!gliding) {
        current = target = root.scrollTop;
        gliding = true;
        // our frames set the position directly; the CSS smooth scrolling would fight them
        document.documentElement.style.scrollBehavior = "auto";
        raf = requestAnimationFrame(frame);
      }
      target = Math.max(0, Math.min(maxTop(), target + dy));
    };

    // keyboard, scrollbar, middle-click or a tap: stop gliding and let that scroll do its thing
    const stop = () => {
      if (!gliding) return;
      cancelAnimationFrame(raf);
      current = target = root.scrollTop;
      finish();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", stop);
    window.addEventListener("mousedown", stop);
    window.addEventListener("touchstart", stop, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("mousedown", stop);
      window.removeEventListener("touchstart", stop);
      cancelAnimationFrame(raf);
      document.documentElement.style.removeProperty("scroll-behavior");
    };
  }, []);

  return null;
}

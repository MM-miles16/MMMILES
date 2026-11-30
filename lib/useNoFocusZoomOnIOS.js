// iPhones zoom the page into any text field under 16px when it's tapped. On iOS only, this adds
// maximum-scale=1 to the viewport while the component using it is on screen: that stops the focus
// zoom, and iOS still lets people pinch-zoom (it ignores maximum-scale for that). Android doesn't
// zoom on focus, so its viewport (and pinch zoom) is left alone. The original viewport comes back
// on leaving. Used by the host-registration screens and the search bar.
import { useEffect } from "react";

export default function useNoFocusZoomOnIOS() {
  useEffect(() => {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const meta = document.querySelector('meta[name="viewport"]');
    if (!ios || !meta) return;
    const before = meta.getAttribute("content") || "width=device-width, initial-scale=1";
    if (/maximum-scale/.test(before)) return;
    meta.setAttribute("content", `${before}, maximum-scale=1`);
    return () => meta.setAttribute("content", before);
  }, []);
}

// MM Miles on Google Maps: the Business Profile's "write a review" page, plus a copy helper for
// sending text there. Google only accepts reviews posted from the customer's own Google account
// (no website can post one for them), so the site copies the text and opens this page; the
// customer picks their stars, pastes and posts.
export const GOOGLE_REVIEW_URL = "https://g.page/r/Cf04Wx5P5v3vEAE/review";

// Copies right away, inside the click, before a new tab takes focus (the async clipboard API
// fails once the page loses focus). Returns true when the text is on the clipboard.
export function copyNow(text) {
  if (!text) return false;
  const back = document.activeElement;
  let ok = false;
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand("copy");
    ta.remove();
  } catch {
    ok = false;
  }
  back?.focus?.({ preventScroll: true });
  if (!ok && navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => {});
    ok = true;
  }
  return ok;
}

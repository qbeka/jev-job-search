// Opens an agreement box that waits for its text to be scrolled to the end. Ticks nothing. See session.ts.
(() => {
  const AGREES = /\b(read|agree|acknowledg|understand|understood|accept|consent|certify)/i;
  const seen = (window.__awjRead ||= new WeakSet());
  const words = (el) => [...(el.labels || [])].map((l) => l.textContent || "").join(" ") + " " + (el.getAttribute("aria-label") || "") + " " + (el.closest("label, fieldset")?.textContent || "").slice(0, 400);
  const scrolls = (n) => n.scrollHeight > n.clientHeight + 4 && n.clientHeight > 0 && /(auto|scroll)/.test(getComputedStyle(n).overflowY) && !n.matches("textarea, select, [role=listbox]");
  let scrolled = 0, shut = 0;
  for (const box of document.querySelectorAll("input[type=checkbox]:disabled, [role=checkbox][aria-disabled=true]")) {
    if (!AGREES.test(words(box))) continue;
    // The nearest part of the page around the box that also holds a scrolling text above it.
    for (let around = box.parentElement; around && around !== document.body; around = around.parentElement) {
      const texts = [...around.querySelectorAll("*")].filter((x) => scrolls(x) && (x.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) && !x.contains(box));
      if (!texts.length) continue;
      shut++;
      for (const t of texts) {
        if (seen.has(t)) continue;
        seen.add(t);
        t.scrollTo({ top: t.scrollHeight, behavior: "instant" });
        // A tab that is not in front draws no frames, and the browser tells of a scroll only on a frame.
        t.dispatchEvent(new Event("scroll"));
        scrolled++;
      }
      break;
    }
  }
  return { scrolled, shut };
})()

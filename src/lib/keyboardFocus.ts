// iPhone düzeltmesi (Y-G6, 07.12): klavye açılınca yazılan alan klavyenin
// altında kalıyordu. Odaklanan alan, klavye açıldıktan sonra görünür bölgenin
// (visualViewport) dışında kalırsa ortaya kaydırılır. Masaüstünde etkisizdir.
const EDITABLE = "input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]), textarea, select, [contenteditable=true]";

export function isHiddenByKeyboard(rect: { top: number; bottom: number }, visibleHeight: number, margin = 12): boolean {
  return rect.bottom > visibleHeight - margin || rect.top < margin;
}

export function installKeyboardFocusFix(win: Window = window): () => void {
  const vv = win.visualViewport;
  if (!vv) return () => {};
  const reveal = () => {
    const el = win.document.activeElement as HTMLElement | null;
    if (!el || !el.matches?.(EDITABLE)) return;
    if (isHiddenByKeyboard(el.getBoundingClientRect(), vv.height)) el.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  let timer: number | undefined;
  const onFocus = (e: FocusEvent) => {
    const t = e.target as Element | null;
    if (!t || typeof t.matches !== "function" || !t.matches(EDITABLE)) return;
    win.clearTimeout(timer);
    timer = win.setTimeout(reveal, 320); // klavye animasyonu bitsin
  };
  win.document.addEventListener("focusin", onFocus);
  vv.addEventListener("resize", reveal);
  return () => {
    win.document.removeEventListener("focusin", onFocus);
    vv.removeEventListener("resize", reveal);
    win.clearTimeout(timer);
  };
}

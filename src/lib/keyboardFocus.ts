// iPhone düzeltmesi (Y-G6, 07.12): klavye açılınca yazılan alan klavyenin
// altında kalıyordu. Odaklanan alan, klavye açıldıktan sonra görünür bölgenin
// (visualViewport) dışında kalırsa ortaya kaydırılır. Masaüstünde etkisizdir.
const EDITABLE = "input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]), textarea, select, [contenteditable=true]";

// getBoundingClientRect düzen görünümüne göredir; görünür bölge (visualViewport) iOS'ta
// klavye açılınca offsetTop kadar kayabilir (denetçi #49) — bu yüzden ikisi birlikte hesaba katılır.
export function isHiddenByKeyboard(rect: { top: number; bottom: number }, visibleHeight: number, margin = 12, visibleTop = 0): boolean {
  return rect.bottom > visibleTop + visibleHeight - margin || rect.top < visibleTop + margin;
}

export function installKeyboardFocusFix(win: Window = window): () => void {
  const vv = win.visualViewport;
  if (!vv) return () => {};
  const reveal = () => {
    const el = win.document.activeElement as HTMLElement | null;
    if (!el || !el.matches?.(EDITABLE)) return;
    if (isHiddenByKeyboard(el.getBoundingClientRect(), vv.height, 12, vv.offsetTop)) el.scrollIntoView({ block: "center", behavior: "smooth" });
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

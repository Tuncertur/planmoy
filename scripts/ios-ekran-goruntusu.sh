#!/usr/bin/env bash
# GERÇEK iOS Simulator ekran görüntüsü (macOS + Xcode gerekir; Codemagic "ios-screenshots" iş akışında çalışır).
# Chromium/web görüntüsü DEĞİLDİR. Kullanım: bash scripts/ios-ekran-goruntusu.sh <App.app yolu> <çıktı klasörü>
set -u
APP="$1"; OUT="$2"; BUNDLE="com.planmoy.app"; mkdir -p "$OUT"
INTERVAL=20; VIEWS=8
# 6.9" (1320x2868) ve 6.5" (1284x2778) cihaz adaylari; yoksa o boyut RAPORLANIR (uydurulmaz)
# macOS /bin/bash 3.2'de "declare -A" yok (17.12 kök neden: liste hep bos donuyordu) -> duz islev
want() { case "$1" in 6.9) echo "iPhone 1[6-7] Pro Max";; 6.5) echo "iPhone 1[1] Pro Max|iPhone XS Max";; esac; }
for SIZE in 6.9 6.5; do
  NAME=$(xcrun simctl list devices available | sed 's/^ *//' | grep -E "^($(want $SIZE)) \(" | head -1 | sed 's/ (.*//')
  UDID=""
  if [ -n "$NAME" ]; then
    UDID=$(xcrun simctl list devices available | grep -F "$NAME (" | head -1 | grep -oE '[0-9A-F]{8}-([0-9A-F]{4}-){3}[0-9A-F]{12}')
  else
    # Hazir cihaz yoksa: bu Xcode'un bildigi uygun cihaz TURUNDEN en yeni iOS calisma ortamiyla olustur (17.12: Codemagic'te liste bos geldi)
    RT=$(xcrun simctl list runtimes available | grep -oE 'com\.apple\.CoreSimulator\.SimRuntime\.iOS-[0-9-]+' | tail -1)
    DT=$(xcrun simctl list devicetypes | sed 's/^ *//' | grep -E "^($(want $SIZE)) \(" | tail -1 | grep -oE 'com\.apple\.CoreSimulator\.SimDeviceType\.[A-Za-z0-9-]+')
    [ -n "$RT" ] && [ -n "$DT" ] && NAME=$(xcrun simctl list devicetypes | grep -F "$DT" | sed 's/^ *//; s/ (.*//') && UDID=$(xcrun simctl create "PM-$SIZE" "$DT" "$RT" 2>/dev/null)
    if [ -n "${UDID:-}" ]; then echo "olusturuldu: $SIZE -> $NAME / $RT"; else echo "olusturulamadi: $SIZE (${DT:-cihaz turu yok} / ${RT:-runtime yok})"; fi
  fi
  if [ -z "$UDID" ]; then echo "NOT AVAILABLE: $SIZE\" cihazi bu Xcode'da yok"; echo "yok" > "$OUT/_${SIZE}-cihaz-yok.txt"; { xcrun simctl list runtimes; xcrun simctl list devicetypes | grep -i iphone; } > "$OUT/_${SIZE}-liste.txt" 2>&1; continue; fi
  echo "== $SIZE\" -> $NAME ($UDID)"
  xcrun simctl boot "$UDID" 2>/dev/null; xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1
  xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3 2>/dev/null
  xcrun simctl location "$UDID" set 38.6431,34.8289   # Urgup (Kapadokya) — gercek GPS yerine simule konum
  xcrun simctl install "$UDID" "$APP" || { echo "kurulum hatasi"; exit 1; }
  xcrun simctl privacy "$UDID" grant location "$BUNDLE" 2>/dev/null; xcrun simctl privacy "$UDID" grant photos "$BUNDLE" 2>/dev/null
  xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null || { echo "acilis hatasi"; exit 1; }
  sleep 15   # giris (Demo) + ilk gorunum
  for i in $(seq 1 $VIEWS); do
    xcrun simctl io "$UDID" screenshot --type=png "$OUT/ios-${SIZE}-$(printf %02d $i).png"
    sleep $INTERVAL
  done
  # kanit: gercek cihaz adi + piksel boyutu
  for f in "$OUT"/ios-${SIZE}-*.png; do echo "$(basename "$f") $(sips -g pixelWidth -g pixelHeight "$f" | awk '/pixel/{printf $2 "x"}')"; done > "$OUT/_${SIZE}-boyutlar.txt"
  echo "$NAME" > "$OUT/_${SIZE}-cihaz.txt"
  xcrun simctl shutdown "$UDID" 2>/dev/null
done
ls -la "$OUT"

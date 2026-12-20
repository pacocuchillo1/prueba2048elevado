#!/bin/sh
# Guarda las portadas en Portadas/. Necesita Chrome y el servidor local (tools/serve.ps1) en marcha.
cd "$(dirname "$0")/.." || exit 1
mkdir -p Portadas
chrome="/c/Program Files/Google/Chrome/Application/chrome.exe"
profile=$(cygpath -w "$(mktemp -d)")
for cover in landscape:1920,1080 portrait:800,1200 square:800,800; do
  name=${cover%%:*}
  size=${cover#*:}
  "$chrome" --headless=new --user-data-dir="$profile" --no-first-run --hide-scrollbars --force-device-scale-factor=1 \
    --window-size="$size" --virtual-time-budget=6000 \
    --screenshot="$(cygpath -w "$PWD/Portadas")\\2048x4-$name-$(echo "$size" | tr , x).png" \
    "http://localhost:8048/tools/covers.html?$name" 2>/dev/null
done

#!/bin/sh
# Guarda las pruebas de estilo en Portadas/estilos/. Necesita Chrome y el servidor local en marcha.
cd "$(dirname "$0")/.." || exit 1
mkdir -p Portadas/estilos
chrome="/c/Program Files/Google/Chrome/Application/chrome.exe"
profile=$(cygpath -w "$(mktemp -d)")
for cover in mundos:1920,1080 minimal:1920,1080 neon:1920,1080 comic:1920,1080 \
  fusion-landscape:1920,1080 fusion-portrait:800,1200 fusion-square:800,800; do
  name=${cover%%:*}
  "$chrome" --headless=new --user-data-dir="$profile" --no-first-run --hide-scrollbars --force-device-scale-factor=1 \
    --window-size="${cover#*:}" --virtual-time-budget=9000 \
    --screenshot="$(cygpath -w "$PWD/Portadas/estilos")\\$name.png" \
    "http://localhost:8048/tools/coverStyles.html?$name" 2>/dev/null
done

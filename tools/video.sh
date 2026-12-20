#!/bin/sh
# Graba los vídeos de muestra en Portadas/. Necesita Chrome y el servidor local (tools/serve.ps1) en marcha.
cd "$(dirname "$0")/.." || exit 1
mkdir -p Portadas
chrome="/c/Program Files/Google/Chrome/Application/chrome.exe"
port=8051
for video in ${*:-landscape:1920x1080 portrait:1080x1620}; do
  name=${video%%:*}
  profile=$(mktemp -d)
  perl tools/receive.pl $port "Portadas/2048x4-video-$name-${video#*:}.mp4" &
  receiver=$!
  "$chrome" --headless=new --user-data-dir="$(cygpath -w "$profile")" --no-first-run --remote-debugging-port=0 \
    --enable-logging=stderr "http://localhost:8048/tools/video.html?$name-$port" 2>"$profile/log.txt" &
  browser=$!
  wait $receiver
  kill $browser
  grep CONSOLE "$profile/log.txt"
done

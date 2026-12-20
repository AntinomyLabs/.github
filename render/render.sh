#!/bin/bash
# render.sh SITE BROWSER: draws the pictures of the profile, from a checkout of antinomylabs.com with
# its packages installed and a Chromium without a window. Needs node, webp and imagemagick.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
frames=$(mktemp -d)
trap 'rm -rf "$frames"' EXIT
node "$here/render.mjs" "$1" "$2" "$frames"
for name in antinomy practice emptiness; do
  img2webp -loop 0 -lossless -d 80 -m 4 -q 75 "$frames/$name"/*.png -o "$here/../profile/$name.webp" &
  # for those who asked their system for less motion
  magick "$frames/$name/0000.png" -define webp:lossless=true "$here/../profile/$name-still.webp" &
done
wait

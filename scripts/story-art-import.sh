#!/bin/sh
# Converts the owner's story art (uploads) into assets/story/follow-you/<key>.webp. Reads docs/story/art-map.tsv (key, upload prefix, note).
# Usage: scripts/story-art-import.sh [uploads-dir]   (default /mnt/user-data/uploads). Cards 480px wide, scenes 1280px wide.
SRC="${1:-/mnt/user-data/uploads}"; OUT=assets/story/follow-you; mkdir -p "$OUT"
while IFS="$(printf '\t')" read -r key pre note; do
  case "$key" in portrait-*) continue ;; esac   # dialogue portraits are cropped by hand from the owner's character sheet (transparent webp), not converted here
  f=$(ls "$SRC"/"$pre"-* 2>/dev/null | head -1); [ -n "$f" ] || { echo "missing $key ($pre)" >&2; continue; }
  case "$key" in card-*) w=480 ;; *) w=1280 ;; esac
  convert "$f" -resize "${w}x" -quality 78 "$OUT/$key.webp"
done < docs/story/art-map.tsv

#!/bin/bash
# Rebuilds public/closed-areas/il from a fresh OpenStreetMap extract. Run every month or two:
#   scripts/closed-areas/build.sh
# Needs osmium-tool (brew install osmium-tool). The extract is kept in ~/Projects/osm-data (not in git).
set -euo pipefail
DATA="$HOME/Projects/osm-data"
PBF="$DATA/israel-and-palestine-latest.osm.pbf"
URL="https://download.geofabrik.de/asia/israel-and-palestine-latest.osm.pbf"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/../../public/closed-areas/il"
mkdir -p "$DATA"
if [ "${1:-}" = "--download" ] || [ ! -f "$PBF" ]; then
  curl -fsSL -o "$PBF.part" "$URL" && curl -fsSL -o "$PBF.md5" "$URL.md5"
  mv "$PBF.part" "$PBF"
  ( cd "$DATA" && [ "$(md5 -q "$PBF")" = "$(cut -d' ' -f1 "$PBF.md5")" ] ) || { echo "checksum mismatch"; exit 1; }
fi
osmium tags-filter "$PBF" \
  wr/amenity=university,college,school,kindergarten,hospital,prison \
  wr/landuse=military \
  wr/access=private,no \
  -o "$DATA/closed.osm.pbf" --overwrite
osmium export "$DATA/closed.osm.pbf" -f geojsonseq --geometry-types=polygon -o "$DATA/closed.geojsonseq" --overwrite
node "$HERE/build.mjs" "$DATA/closed.geojsonseq" "$OUT" "Geofabrik israel-and-palestine $(date -r "$PBF" +%Y-%m-%d)"

#!/bin/sh
# Run from the project root with gltfpack 1.3 on PATH.
set -eu
preview(){
  input=$1
  shift
  gltfpack -i "$input" -o "src/previews/${input##*/}" -cc -ce ext -si 0.20 -se 0.0015 -kv -km -vtf -kn -vpf "$@"
}
preview public/studio/bluebell.glb
preview jade/pearl.glb
temp=$(mktemp -d)
for asset in valentine/valentine.glb rocker/chestnut.glb; do
  packed="$temp/${asset##*/}"
  python3 src/previews/resize.py "$asset" "$packed"
  preview "$packed"
  unlink "$packed"
done
rmdir "$temp"

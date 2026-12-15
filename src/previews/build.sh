#!/bin/sh
# Run from the project root with gltfpack 1.3 on PATH.
set -eu
preview(){
  input=$1
  shift
  gltfpack -i "$input" -o "src/previews/${input##*/}" -cc -ce ext -si 0.14 -se 0.004 -km -vtf "$@"
}
preview public/studio/bluebell.glb -kn
preview jade/pearl.glb -kn -vpf
temp=$(mktemp -d)
for asset in valentine/valentine.glb rocker/chestnut.glb; do
  packed="$temp/${asset##*/}"
  python3 src/previews/resize.py "$asset" "$packed"
  preview "$packed"
  unlink "$packed"
done
rmdir "$temp"

#!/usr/bin/env bash
# Fetch pinned public dependencies, not project code. Run from the repository root.
set -euo pipefail
mkdir -p dist/vendor dist/env
d="$(mktemp -d)"
trap 'rm -rf "$d"' EXIT
curl -fLSs 'https://registry.npmjs.org/three/-/three-0.180.0.tgz' -o "$d/three.tgz"
printf '%s  %s\n' ad66d724565ee29a2467277fa84daa5ed0211d6b8d446e9ef29f6bae0cd14144 "$d/three.tgz" | sha256sum -c
for name in module core; do
  target="dist/vendor/three.$name.min.js"
  [ "$name" = module ] && target="dist/vendor/three.module.js"
  tar -xOf "$d/three.tgz" "package/build/three.$name.min.js" > "$target"
done
tar -xOf "$d/three.tgz" package/LICENSE >dist/vendor/LICENSE
tar -xOf "$d/three.tgz" package/examples/jsm/loaders/HDRLoader.js | sed "s/from 'three'/from '.\/three.module.js'/" >dist/vendor/HDRLoader.js
curl -fLSs https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/industrial_sunset_1k.hdr -o "$d/sky.hdr"
printf '%s  %s\n' 808d615bfa3cf8836810a4379c5007a060db283434005b41939b4b4bbc5ae7a7 "$d/sky.hdr" | sha256sum -c
mv "$d/sky.hdr" dist/env/industrial-sunset.hdr
# Optional concept artwork. The standalone SVG is the fallback if the Site is unavailable.
if curl -fLSs --max-time 15 https://blackglass-fps.benclawbot.chatgpt.site/key-art.webp -o "$d/key-art.webp" &&
  printf '%s  %s\n' 3b1724445f30c5fb2fba9b8436e5419d80ec2ce9fc5c8acc378f85acaad7afa3 "$d/key-art.webp" | sha256sum -c; then
  mv "$d/key-art.webp" dist/key-art.webp
fi

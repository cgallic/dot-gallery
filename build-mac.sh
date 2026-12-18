#!/bin/bash
set -euo pipefail
[[ $(uname -sm) == 'Darwin arm64' ]]
mkdir -p dist
bundle="dist/Dot Gallery.app"
if [[ -e "$bundle" ]]; then echo "Build into a clean dist directory"; exit 1; fi
ditto node_modules/electron/dist/Electron.app "$bundle"
resources="$bundle/Contents/Resources"
app="$resources/app"
native="$app/node_modules/koffi"
mkdir -p "$native/build/koffi/darwin_arm64"
cp index.html style.css ui.js dot.js main.cjs mac.cjs dots.cjs smoke.cjs preload.cjs package.json LICENSE "$app/"
mkdir -p "$app/skill/dot-gallery"
cp skill/dot-gallery/{SKILL.md,report.py} "$app/skill/dot-gallery/"
cp node_modules/koffi/{index.js,package.json,LICENSE.txt} "$native/"
cp node_modules/koffi/build/koffi/darwin_arm64/koffi.node "$native/build/koffi/darwin_arm64/"
cp node_modules/electron/LICENSE "$resources/Electron-LICENSE.txt"
cp node_modules/electron/dist/LICENSES.chromium.html "$resources/"
cp icon.icns "$resources/Dot.icns"
plist="$bundle/Contents/Info.plist"
plutil -replace CFBundleIdentifier -string com.cgallic.dotgallery "$plist"
plutil -replace CFBundleName -string 'Dot Gallery' "$plist"
plutil -replace CFBundleDisplayName -string 'Dot Gallery' "$plist"
plutil -replace CFBundleIconFile -string 'Dot.icns' "$plist"
plutil -replace CFBundleShortVersionString -string "$(node -p 'require("./package.json").version')" "$plist"
codesign --force -s - "$native/build/koffi/darwin_arm64/koffi.node"
codesign --force --deep -s - "$bundle"
codesign --verify --deep --strict --verbose "$bundle"
ditto -c -k --keepParent "$bundle" dist/Dot-Gallery-mac-arm64.zip
mkdir dist/check
ditto -x -k dist/Dot-Gallery-mac-arm64.zip dist/check
codesign --verify --deep --strict "dist/check/Dot Gallery.app"
"dist/check/Dot Gallery.app/Contents/MacOS/Electron" --gallery-smoke
shasum -a 256 dist/Dot-Gallery-mac-arm64.zip

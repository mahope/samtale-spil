#!/usr/bin/env bash
# "Del som billede" in Safari on an iPhone simulator (#103). Needs macOS with Xcode and the website built in out/.
# Usage: bash scripts/safari/run.sh <folder for screenshots>
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
mkdir -p "$1"
shots="$(cd "$1" && pwd)"
work="$(mktemp -d)"
sim=""
server=""
cleanup() {
  [ -z "$server" ] || kill "$server" 2>/dev/null || true
  [ -z "$sim" ] || { xcrun simctl shutdown "$sim"; xcrun simctl delete "$sim"; } >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

test -f "$root/out/spil/venner/index.html" || { echo "Byg websitet først (out/ mangler)"; exit 1; }

# A simulator of its own, so no other simulator on the Mac is touched
read -r type runtime version < <(xcrun simctl list -j runtimes | python3 -c '
import json, sys
runtimes = [r for r in json.load(sys.stdin)["runtimes"] if r["isAvailable"] and r.get("platform") == "iOS"]
newest = max(runtimes, key=lambda r: [int(n) for n in r["version"].split(".")])
phones = [d for d in newest["supportedDeviceTypes"] if d["productFamily"] == "iPhone"]
standard = [d for d in phones if d["name"].split()[-1].isdigit()]
phone = max(standard, key=lambda d: int(d["name"].split()[-1]))
print(phone["identifier"], newest["identifier"], newest["version"])')
echo "Simulator: ${type##*.}, iOS $version"
sim="$(xcrun simctl create "snakkespil-safari-$$" "$type" "$runtime")"
xcrun simctl bootstatus "$sim" -b >/dev/null

port="$(python3 -c 'import socket; s = socket.socket(); s.bind(("", 0)); print(s.getsockname()[1])')"
python3 -m http.server "$port" --directory "$root/out" >/dev/null 2>&1 &
server=$!
# localhost counts as secure, the Mac's own address over http does not: there Safari has no navigator.share
address="$(ipconfig getifaddr "$(route -n get default | awk '/interface:/ {print $2}')")"
curl -sf --retry 10 --retry-connrefused -o /dev/null "http://$address:$port/"

TEST_RUNNER_SHOTS="$shots" TEST_RUNNER_SECURE_URL="http://localhost:$port" TEST_RUNNER_PLAIN_URL="http://$address:$port" \
  xcodebuild test -project "$here/SafariShare.xcodeproj" -scheme SafariShare -destination "id=$sim" -derivedDataPath "$work/dd"

# What Safari really handed over: one picture in Photos and one in Downloads, both in full size
data="$HOME/Library/Developer/CoreSimulator/Devices/$sim/data"
check() {
  local size
  [ -n "$2" ] && [ "$(wc -l <<< "$2")" -eq 1 ] || { echo "$1: ventede ét billede, fandt: ${2:-intet}"; exit 1; }
  size="$(sips -g pixelWidth -g pixelHeight "$2" | awk '/pixel/ {printf "%s ", $2}')"
  [ "$size" = "1080 1350 " ] || { echo "$1: forkert størrelse: $size"; exit 1; }
  echo "$1: $(basename "$2"), $size"
}
# A new simulator comes with sample photos, so only count what came after the share sheet opened
saved="$(find "$data/Media/DCIM" -type f -newer "$shots/2-share-sheet.png" 2>/dev/null || true)"
check "Fotos" "$saved"
cp "$saved" "$shots/saved-to-photos.${saved##*.}"
check "Overførsler" "$(find "$data" -type f -name 'snakkespil-venner*.png' 2>/dev/null || true)"

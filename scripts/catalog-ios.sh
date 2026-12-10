#!/usr/bin/env bash
# Screenshots the catalog in Safari on an iOS Simulator, in light and dark, at each section.
# Playwright's WebKit is not the iPhone web view: backdrop blur, safe areas and the system text
# styles only show their real behaviour here. An optional manual check for iPhone-specific visuals, not part of npm test or CI.
#
# Usage: npm run catalog:ios   (macOS with Xcode; creates a "glass-controls catalog" iPhone once)
set -euo pipefail
cd "$(dirname "$0")/.."

name="glass-controls catalog"
port=5199
out=catalog/ios
sections=(control-group popover sheet sheet-phone scroll-edge phone-layout motion-demo)

runtimes=$(xcrun simctl list runtimes -j)
runtime=$(jq -r '[.runtimes[] | select(.platform == "iOS" and .isAvailable)] | last | .identifier // empty' <<< "$runtimes")
[[ -n "$runtime" ]] || { echo "No iOS simulator runtime installed." >&2; exit 1; }
# The newest iPhone this runtime supports.
type=$(jq -r --arg r "$runtime" '[.runtimes[] | select(.identifier == $r) | .supportedDeviceTypes[] | select(.name | startswith("iPhone"))] | last | .identifier // empty' <<< "$runtimes")
[[ -n "$type" ]] || { echo "$runtime supports no iPhone device type." >&2; exit 1; }
device=$(xcrun simctl list devices -j | jq -r --arg name "$name" '[.devices[][] | select(.name == $name and .isAvailable)] | first | .udid // empty')
[[ -n "$device" ]] || device=$(xcrun simctl create "$name" "$type" "$runtime")

booted_here=0
if ! xcrun simctl list devices booted -j | jq -e --arg d "$device" '[.devices[][] | select(.udid == $d)] | length > 0' > /dev/null; then
  xcrun simctl boot "$device"
  booted_here=1
fi
xcrun simctl bootstatus "$device" -b > /dev/null

npx vite --port "$port" --strictPort --host 127.0.0.1 > /dev/null 2>&1 &
server=$!
cleanup() {
  kill "$server" 2> /dev/null || true
  if (( booted_here )); then xcrun simctl shutdown "$device" || true; fi
}
trap cleanup EXIT
for _ in $(seq 1 50); do curl -sf "http://127.0.0.1:$port/catalog.html" > /dev/null && break; sleep 0.2; done

display=()
if ! xcrun simctl io "$device" screenshot --type=png /dev/null > /dev/null 2>&1; then display=(--display=1); fi
mkdir -p "$out"
for scheme in light dark; do
  xcrun simctl ui "$device" appearance "$scheme"
  for section in "${sections[@]}"; do
    xcrun simctl openurl "$device" "http://127.0.0.1:$port/catalog.html#$section"
    sleep 3 # Safari loads, scrolls to the anchor and settles any animation
    # Devices with more than one screen need one named; the primary is 1.
    xcrun simctl io "$device" screenshot --type=png "${display[@]}" "$out/$scheme-$section.png" > /dev/null
  done
done
shots=("$out"/*.png)
echo "Wrote ${#shots[@]} screenshots to $out/"

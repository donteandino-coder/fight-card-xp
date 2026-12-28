#!/bin/bash
# Builds the iPhone app on a rented Mac, runs it on a pretend iPhone, tests it and takes pictures. No Apple account needed for this.
set -eo pipefail
cd "$(dirname "$0")"
source ./prepare.sh
xcodebuild -project FightCard.xcodeproj -scheme FightCard -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath dd CODE_SIGNING_ALLOWED=NO build 2>&1 | tee out/build.log | grep -E "error:|warning: .*swift|BUILD" || true
APP=$(ls -d dd/Build/Products/Debug-iphonesimulator/FightCard.app)
xcodebuild -project FightCard.xcodeproj -scheme FightCard -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath dd CODE_SIGNING_ALLOWED=NO build 2>&1 | grep -E "error:|BUILD" | sed 's/^/real iPhone: /' | tee out/device.txt || true
ID=com.donteandino.fightcardxp
DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
L=[(k,d) for k,v in json.load(sys.stdin)['devices'].items() if 'iOS-26' in k for d in v if d['name'] in ('iPhone 17','iPhone 16','iPhone 17e','iPhone 16e','iPhone 17 Pro')]
L.sort(key=lambda x:x[0]); print(L[-1][1]['udid'])")
echo "$(date +%T) starting the pretend iPhone"
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; } # macOS has no timeout command
limit 900 xcrun simctl bootstatus "$DEV" -b | tail -3 || { echo "PRETEND IPHONE DID NOT START" | tee -a out/results.txt; cat out/device.txt >> out/results.txt; exit 1; }
echo "$(date +%T) it is on"
xcrun simctl install "$DEV" "$APP"
xcrun simctl privacy "$DEV" grant location "$ID"; xcrun simctl privacy "$DEV" grant microphone "$ID" || true
xcrun simctl location "$DEV" set 40.7128,-74.0060
run() { # screen to leave open
  xcrun simctl terminate "$DEV" $ID 2>/dev/null || true
  D=$(xcrun simctl get_app_container "$DEV" $ID data); rm -f "$D/Documents/selftest.txt"
  limit 180 xcrun simctl launch "$DEV" $ID --selftest "tab:$1" >/dev/null || echo "slow to open" >> out/results.txt
  for i in $(seq 1 120); do [ -f "$D/Documents/selftest.txt" ] && break; sleep 1; done
  sleep 2; xcrun simctl io "$DEV" screenshot "out/$1.png" >/dev/null 2>&1
  { echo "== $1"; cat "$D/Documents/selftest.txt" 2>/dev/null || echo "NO ANSWER"; echo; } | tee -a out/results.txt
}
for t in first card chess books span dad; do run $t; done
# Does the card survive if iOS wipes the web storage?
xcrun simctl terminate "$DEV" $ID || true
D=$(xcrun simctl get_app_container "$DEV" $ID data); ls -la "$D/Library/Application Support" >> out/results.txt || true
rm -rf "$D/Library/WebKit" "$D/Library/Caches/WebKit"; echo "-- web storage wiped --" >> out/results.txt
run card
for f in out/*.png; do sips -Z 1100 "$f" >/dev/null; done
cat out/device.txt >> out/results.txt

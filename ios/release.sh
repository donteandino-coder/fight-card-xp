#!/bin/bash
# Makes the signed app and sends it to TestFlight. Run by hand only. Apple signs it in the cloud, so no certificate is kept here.
set -eo pipefail
cd "$(dirname "$0")"
for v in ASC_KEY_ID ASC_ISSUER_ID ASC_KEY_P8 APPLE_TEAM_ID; do [ -n "${!v}" ] || { echo "Missing secret: $v"; exit 1; }; done
export -n ASC_KEY_ID ASC_ISSUER_ID ASC_KEY_P8 # no other program gets to see the keys
source ./prepare.sh
KEY="$RUNNER_TEMP/AuthKey_$ASC_KEY_ID.p8"; (umask 077; printf '%s\n' "$ASC_KEY_P8" > "$KEY"); trap 'rm -f "$KEY"' EXIT
grep -q "BEGIN PRIVATE KEY" "$KEY" || { echo "The key secret does not look right. Paste the whole file, first line to last."; exit 1; }
A=(-allowProvisioningUpdates -authenticationKeyPath "$KEY" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID")
xcodebuild -project FightCard.xcodeproj -scheme FightCard -configuration Release -destination 'generic/platform=iOS' -archivePath out/FightCard.xcarchive CURRENT_PROJECT_VERSION="$BUILD" CODE_SIGNING_ALLOWED=NO archive > out/archive.log 2>&1 || { grep -E "error:" out/archive.log; tail -20 out/archive.log; exit 1; }
cat > out/export.plist <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>signingStyle</key><string>automatic</string>
<key>teamID</key><string>$APPLE_TEAM_ID</string>
<key>manageAppVersionAndBuildNumber</key><false/>
<key>uploadSymbols</key><true/>
</dict></plist>
P
xcodebuild -exportArchive -archivePath out/FightCard.xcarchive -exportPath out/export -exportOptionsPlist out/export.plist "${A[@]}"
echo "Sent build $BUILD to TestFlight"

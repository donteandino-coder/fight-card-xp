# Shared first half: pick Xcode, copy the web app in, make the icon and the project. Run from the ios folder.
sudo xcode-select -s "$(ls -d /Applications/Xcode_26*.app | sort -V | tail -1)" || true
xcodebuild -version
rm -rf www Assets.xcassets out && mkdir -p www out Assets.xcassets/AppIcon.appiconset Assets.xcassets/Ring.colorset
cp ../*.js ../*.css ../*.html ../*.png ../*.woff ../*.mp3 ../*.webmanifest ../anton-license.txt www/
rm -f www/sw.js www/round20.mp3
cp icon-1024.png Assets.xcassets/AppIcon.appiconset/
echo '{"info":{"author":"xcode","version":1}}' > Assets.xcassets/Contents.json
echo '{"images":[{"filename":"icon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}' > Assets.xcassets/AppIcon.appiconset/Contents.json
echo '{"colors":[{"idiom":"universal","color":{"color-space":"srgb","components":{"red":"0xF3","green":"0xC3","blue":"0x2F","alpha":"1.000"}}}],"info":{"author":"xcode","version":1}}' > Assets.xcassets/Ring.colorset/Contents.json
# The ready-made copy takes seconds. Building it from scratch on an Intel Mac takes 11 minutes, so that is only the backup.
if ! which xcodegen; then curl -fsSL -o /tmp/xg.zip https://github.com/yonaskolb/XcodeGen/releases/download/2.49.1/xcodegen.zip && unzip -qo /tmp/xg.zip -d /tmp/xg && export PATH="/tmp/xg/xcodegen/bin:$PATH"; fi
xcodegen --version || brew install xcodegen
xcodegen generate

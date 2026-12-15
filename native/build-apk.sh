#!/usr/bin/env bash
# Сборка нативного APK: aapt2 -> javac -> d8 -> assets + classes.dex -> zipalign -> apksigner.
# Ни Gradle, ни AndroidX: только Android SDK и JDK.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"

SDK="D:/AndroidBuild/android-sdk"
BT="$SDK/build-tools/35.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
JBIN="$(dirname "$(command -v java)")"

VERSION_NAME="${1:-1.0}"
VERSION_CODE="${2:-1}"
OUT="native/build"
APK="apk/OlympRadar-v$VERSION_NAME.apk"

echo "== 1/6 База из сайта -> native/assets"
npx vite build --ssr scripts/native-data.ts --outDir .scratch/ssr --emptyOutDir >/dev/null
node .scratch/ssr/native-data.js

echo "== 2/6 Ресурсы"
rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex" "$OUT/pack/assets"
"$BT/aapt2" compile --dir native/res -o "$OUT/res.zip"
"$BT/aapt2" link \
    -o "$OUT/app.unsigned.apk" \
    -I "$PLATFORM" \
    --manifest native/AndroidManifest.xml \
    -R "$OUT/res.zip" \
    --java "$OUT/gen" \
    --min-sdk-version 26 \
    --target-sdk-version 34 \
    --version-code "$VERSION_CODE" \
    --version-name "$VERSION_NAME" \
    --auto-add-overlay

echo "== 3/6 Java"
find native/java "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
"$JBIN/javac" -source 8 -target 8 -nowarn -bootclasspath "$PLATFORM" \
    -d "$OUT/classes" @"$OUT/sources.txt"

echo "== 4/6 DEX"
find "$OUT/classes" -name '*.class' > "$OUT/classes.txt"
java -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 \
    --lib "$PLATFORM" --min-api 26 --output "$OUT/dex" \
    $(tr '\n' ' ' < "$OUT/classes.txt")

echo "== 5/6 Упаковка"
cp native/assets/*.json "$OUT/pack/assets/"
(cd "$OUT/pack" && "$JBIN/jar" --update --file="$ROOT/$OUT/app.unsigned.apk" assets)
(cd "$OUT/dex" && "$JBIN/jar" --update --file="$ROOT/$OUT/app.unsigned.apk" classes.dex)

if "$JBIN/jar" --list --file="$OUT/app.unsigned.apk" | grep -q '\\'; then
    echo "ОШИБКА: в APK есть имена с обратными слэшами"; exit 1
fi
for entry in assets/catalog.json assets/catalog-live.json classes.dex; do
    if ! "$JBIN/jar" --list --file="$OUT/app.unsigned.apk" | grep -qx "$entry"; then
        echo "ОШИБКА: $entry не упакован"; exit 1
    fi
done

"$BT/zipalign" -f -p 4 "$OUT/app.unsigned.apk" "$OUT/app.aligned.apk"

echo "== 6/6 Подпись"
mkdir -p apk native/keystore
if [ ! -f native/keystore/olympradar.jks ]; then
    "$JBIN/keytool" -genkeypair -keystore native/keystore/olympradar.jks \
        -storepass olympradar -keypass olympradar -alias olympradar \
        -keyalg RSA -keysize 2048 -validity 10000 \
        -dname "CN=OlympRadar, OU=Apps, O=OlympRadar, C=RU"
fi
java -jar "$BT/lib/apksigner.jar" sign \
    --ks native/keystore/olympradar.jks --ks-key-alias olympradar \
    --ks-pass pass:olympradar --key-pass pass:olympradar \
    --out "$APK" "$OUT/app.aligned.apk"
java -jar "$BT/lib/apksigner.jar" verify "$APK" && echo "подпись верна"
"$BT/zipalign" -c 4 "$APK" && echo "выравнивание верно"
ls -la "$APK"

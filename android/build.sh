#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
TOOLCHAIN_DIR="${TOOLCHAIN_DIR:-$HOME/.gemini/antigravity/scratch/.android-toolchain}"

export JAVA_HOME="${JAVA_HOME:-$TOOLCHAIN_DIR/jdk-17/Contents/Home}"
export ANDROID_HOME="${ANDROID_HOME:-$TOOLCHAIN_DIR/sdk}"
BUILD_TOOLS="$ANDROID_HOME/build-tools/34.0.0"
PLATFORM_JAR="$ANDROID_HOME/platforms/android-34/android.jar"

AAPT2="$BUILD_TOOLS/aapt2"
D8="$BUILD_TOOLS/d8"
ZIPALIGN="$BUILD_TOOLS/zipalign"
APKSIGNER="$BUILD_TOOLS/apksigner"
JAVAC="$JAVA_HOME/bin/javac"
KEYTOOL="$JAVA_HOME/bin/keytool"

OUT_DIR="$PROJECT_DIR/build"
GEN_DIR="$OUT_DIR/gen"
CLS_DIR="$OUT_DIR/classes"
DEX_DIR="$OUT_DIR/dex"
KEYSTORE="$PROJECT_DIR/debug.keystore"
APK_UNALIGNED="$OUT_DIR/app-unaligned.apk"
APK_ALIGNED="$OUT_DIR/app-aligned.apk"
APK_FINAL="$OUT_DIR/EasypodCompanion-debug.apk"

rm -rf "$OUT_DIR"
mkdir -p "$GEN_DIR" "$CLS_DIR" "$DEX_DIR"

echo "==> 1/6 Compiling resources with aapt2..."
"$AAPT2" compile --dir "$PROJECT_DIR/res" -o "$OUT_DIR/res.zip"

echo "==> 2/6 Linking resources & generating R.java..."
ASSETS_FLAG=""
if [ -d "$PROJECT_DIR/assets" ]; then
  ASSETS_FLAG="-A $PROJECT_DIR/assets"
fi
"$AAPT2" link \
  -o "$APK_UNALIGNED" \
  -I "$PLATFORM_JAR" \
  --manifest "$PROJECT_DIR/AndroidManifest.xml" \
  --java "$GEN_DIR" \
  --auto-add-overlay \
  $ASSETS_FLAG \
  "$OUT_DIR/res.zip"

echo "==> 3/6 Compiling Java sources..."
find "$PROJECT_DIR/src" "$GEN_DIR" -name "*.java" > "$OUT_DIR/sources.txt"
"$JAVAC" \
  --release 8 \
  -cp "$PLATFORM_JAR" \
  -d "$CLS_DIR" \
  -Xlint:deprecation \
  @"$OUT_DIR/sources.txt"

echo "==> 4/6 Converting bytecode to DEX with d8..."
find "$CLS_DIR" -name "*.class" > "$OUT_DIR/classes.txt"
"$D8" \
  --min-api 24 \
  --lib "$PLATFORM_JAR" \
  --output "$DEX_DIR" \
  $(cat "$OUT_DIR/classes.txt")

echo "==> 5/6 Packaging classes.dex & aligning APK..."
(cd "$DEX_DIR" && zip -q -u "$APK_UNALIGNED" classes.dex)
"$ZIPALIGN" -f -p 4 "$APK_UNALIGNED" "$APK_ALIGNED"

echo "==> 6/6 Signing & verifying APK..."
if [ ! -f "$KEYSTORE" ]; then
  "$KEYTOOL" -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass android \
    -alias androiddebugkey \
    -keypass android \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
fi

"$APKSIGNER" sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:android \
  --key-pass pass:android \
  --ks-key-alias androiddebugkey \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$APK_FINAL" \
  "$APK_ALIGNED"

"$APKSIGNER" verify --verbose "$APK_FINAL" | head -n 12
ls -lh "$APK_FINAL"
echo "SUCCESS: $APK_FINAL"

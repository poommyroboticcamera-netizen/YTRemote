#!/bin/bash
set -eu
expected=8d8064c1636fdaef7189dd9055c7d59950a8940a12f2293956446ec3c109fd82
if command -v sha256sum >/dev/null; then
  actual="$(sha256sum libs/zxing-core-3.5.3.jar)"
else
  actual="$(shasum -a 256 libs/zxing-core-3.5.3.jar)"
fi
[ "${actual%% *}" = "$expected" ] || { echo "ZXing checksum mismatch" >&2; exit 1; }
platform="$1/android-35/android.jar"
tools="$1/android-15"
work="$2"
out="$3"
mkdir -p "$work/classes"
"$tools/aapt2" compile --dir res -o "$work/res.zip"
"$tools/aapt2" link -A assets -I "$platform" --manifest AndroidManifest.xml --java "$work/java" -o "$work/base.apk" "$work/res.zip"
java com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -classpath libs/zxing-core-3.5.3.jar -d "$work/classes" BeamActivity.java ScreenChooser.java BeamEqualizer.java BeamQr.java ScanActivity.java "$work/java/local/beam/remote/R.java"
"$tools/d8" --min-api 26 --lib "$platform" --output "$work" libs/zxing-core-3.5.3.jar "$work/classes/local/beam/remote/"*.class
(cd "$work" && zip -q -j base.apk classes.dex)
"$tools/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-key-alias beam --ks-pass env:SIGN_PASS --key-pass env:SIGN_PASS --out "$out" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$out"

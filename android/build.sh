#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
tools="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
platform="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}"
mkdir -p build/classes build/dex
if [[ -n "${ECJ:-}" ]]; then
    java -jar "$ECJ" -1.8 -proc:none -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d build/classes android/Main.java
else
    javac -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d build/classes android/Main.java
fi
"$tools/d8" --min-api 26 --lib "$platform" --output build/dex build/classes/com/nastylex/openworld/*.class
"$tools/aapt" package -f -M android/AndroidManifest.xml -S android/res -I "$platform" -A web -F build/app.apk
(cd build/dex && zip -q ../app.apk classes.dex)
"$tools/zipalign" -f 4 build/app.apk build/aligned.apk
if [[ ! -f build/debug.jks ]]; then
    keytool -genkeypair -keystore build/debug.jks -alias debug -keyalg RSA -validity 3650 -storepass android -keypass android -dname 'CN=Open World Debug'
fi
"$tools/apksigner" sign --ks build/debug.jks --ks-pass pass:android --out build/OpenWorld.apk build/aligned.apk
"$tools/apksigner" verify --verbose build/OpenWorld.apk

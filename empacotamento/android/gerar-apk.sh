#!/bin/bash
# Gera o APK (Linux com: android-sdk-platform-23 aapt apksigner zipalign dalvik-exchange openjdk-17)
set -e
cd "$(dirname "$0")"
SDK=/usr/lib/android-sdk
JAR=$SDK/platforms/android-23/android.jar
BT=$(ls -d $SDK/build-tools/* | tail -1)
VERSAO=${1:-0.7.0}
rm -rf build && mkdir -p build/gen build/obj build/apk assets/www
cp ../../dist-arquivo/index.html assets/www/index.html
aapt package -f -m -J build/gen -S res -M AndroidManifest.xml -I $JAR
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -classpath $JAR -d build/obj $(find src build/gen -name '*.java')
$BT/dx --dex --min-sdk-version=24 --output=build/apk/classes.dex build/obj
aapt package -f -M AndroidManifest.xml -S res -A assets -I $JAR -F build/sem-assinatura.apk
(cd build/apk && aapt add ../sem-assinatura.apk classes.dex >/dev/null)
zipalign -f -p 4 build/sem-assinatura.apk build/alinhado.apk
: "${GS_KEYSTORE_PASS:?Defina GS_KEYSTORE_PASS com a senha da chave de assinatura}"
apksigner sign --ks "${GS_KEYSTORE:-chave-gestao.jks}" --ks-pass env:GS_KEYSTORE_PASS --key-pass env:GS_KEYSTORE_PASS --out "build/GestaoSeguranca-v$VERSAO.apk" build/alinhado.apk
apksigner verify --print-certs "build/GestaoSeguranca-v$VERSAO.apk" | head -2
echo "APK: build/GestaoSeguranca-v$VERSAO.apk"

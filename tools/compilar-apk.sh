#!/usr/bin/env bash
# Compila dist/porto-prisma.apk, dist/index.html e dist/versao.json.
# Precisa de: aapt apksigner zipalign dalvik-exchange libandroid-23-java, JDK e Node.
# Assinatura: CHAVE (arquivo .jks), CHAVE_SENHA e, se quiser, REPO e VERSAO.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${CHAVE:?informe o arquivo da chave em CHAVE}" "${CHAVE_SENHA:?informe a senha em CHAVE_SENHA}"
export CHAVE_SENHA
REPO="${REPO:-SturtEw/porto-prisma}"
VERSAO="${VERSAO:-$(git rev-list --count HEAD)}"
NOME="$(node -p "require('./versao.json').nome").$VERSAO"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
T=dist/tmp; rm -rf "$T"; mkdir -p "$T/src/br/com/portoprisma/jogo" "$T/cls" "$T/assets"
node tools/testar-regras.js
node tools/montar-html.js "$VERSAO"
cp dist/index.html "$T/assets/"
echo "package br.com.portoprisma.jogo; final class BuildInfo { static final int VERSION = $VERSAO; static final String REPO = \"$REPO\"; }" > "$T/src/br/com/portoprisma/jogo/BuildInfo.java"
javac -nowarn -source 8 -target 8 -encoding UTF-8 -bootclasspath "$JAR" -d "$T/cls" "$T/src/br/com/portoprisma/jogo/BuildInfo.java" android/java/br/com/portoprisma/jogo/*.java
dalvik-exchange --dex --min-sdk-version=24 --output="$T/classes.dex" "$T/cls"
aapt package -f -0 arsc --version-code "$VERSAO" --version-name "$NOME" -M android/AndroidManifest.xml -S android/res -A "$T/assets" -I "$JAR" -F "$T/a.apk"
(cd "$T" && aapt add a.apk classes.dex > /dev/null)
zipalign -f -p 4 "$T/a.apk" "$T/b.apk"
apksigner sign --ks "$CHAVE" --ks-pass env:CHAVE_SENHA --min-sdk-version 24 --out dist/porto-prisma.apk "$T/b.apk"
apksigner verify --min-sdk-version 24 --print-certs dist/porto-prisma.apk | grep -i 'SHA-256'
node -e "const fs=require('fs'),h=require('crypto').createHash('sha256').update(fs.readFileSync('dist/index.html')).digest('hex');fs.writeFileSync('dist/versao.json',JSON.stringify({versao:+process.argv[1],nome:process.argv[2],apkMinimo:require('./versao.json').apkMinimo,sha256:h},null,2))" "$VERSAO" "$NOME"
rm -rf "$T" dist/*.idsig; ls -la dist/porto-prisma.apk

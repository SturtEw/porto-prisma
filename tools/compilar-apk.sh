#!/usr/bin/env bash
# Gera dist/porto-prisma.apk, dist/porto-prisma.aab, dist/index.html e dist/versao.json.
# Precisa de Node, JDK 17, Gradle 8.13 e SDK Android 36.
# Assinatura: CHAVE (caminho completo do .jks) e CHAVE_SENHA. Opcionais: REPO e VERSAO.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${CHAVE:?informe o arquivo da chave em CHAVE}" "${CHAVE_SENHA:?informe a senha em CHAVE_SENHA}"
export CHAVE CHAVE_SENHA REPO="${REPO:-SturtEw/porto-prisma}" VERSAO="${VERSAO:-$(git rev-list --count HEAD)}"
export NOME="$(node -p "require('./versao.json').nome").$VERSAO"
node tools/testar-regras.js
node tools/montar-html.js "$VERSAO"
mkdir -p android/app/src/main/assets
cp dist/index.html android/app/src/main/assets/
(cd android && gradle --no-daemon -q assembleRelease bundleRelease)
cp android/app/build/outputs/apk/release/app-release.apk dist/porto-prisma.apk
cp android/app/build/outputs/bundle/release/app-release.aab dist/porto-prisma.aab
node -e "const fs=require('fs'),h=require('crypto').createHash('sha256').update(fs.readFileSync('dist/index.html')).digest('hex');fs.writeFileSync('dist/versao.json',JSON.stringify({versao:+process.env.VERSAO,nome:process.env.NOME,apkMinimo:require('./versao.json').apkMinimo,sha256:h},null,2))"
ls -la dist

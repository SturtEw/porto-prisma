#!/usr/bin/env bash
# Roda o teste de amigos contra o Firestore de verdade, no emulador oficial, com firebase/firestore.rules. Precisa de Java 21.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -n "${JAVA_HOME_21_X64:-}" ]; then export JAVA_HOME="$JAVA_HOME_21_X64" PATH="$JAVA_HOME_21_X64/bin:$PATH"; fi
CHROME="${CHROME:-$(which google-chrome)}" npx --yes firebase-tools@14 emulators:exec --only firestore --project porto-teste "node tools/testar-social.js"

#!/usr/bin/env bash
# Instala o APK no emulador aberto e confirma que o jogo carrega sem travar.
set -eu
# Fica 'falhou' até o fim. Se o emulador nem ligar, o arquivo não existe.
echo falhou > dist/emulador.txt
adb install -r dist/porto-prisma.apk
adb logcat -c
adb shell am start -W -n br.com.portoprisma.jogo/.MainActivity
for i in $(seq 1 30); do adb logcat -d | grep -q "PortoPrisma: jogo pronto" && ok=1 && break; sleep 2; done
sleep 3
adb exec-out screencap -p > dist/emulador.png || true
adb logcat -b crash -d | grep -A15 "Process: br.com.portoprisma.jogo" && { echo "::error::O app travou no emulador"; exit 1; }
[ "${ok:-}" = 1 ] || { adb logcat -d | grep -iE "chromium|PortoPrisma" | tail -30; echo "::error::O jogo não carregou no emulador"; exit 1; }
adb shell pidof br.com.portoprisma.jogo
echo passou > dist/emulador.txt
echo "jogo abriu no emulador"

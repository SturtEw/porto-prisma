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
# Aceita os termos, achando o botão pela acessibilidade, e fotografa a vila e a fase 1.
toca() { adb shell uiautomator dump /sdcard/t.xml > /dev/null 2>&1; P=$(adb shell cat /sdcard/t.xml | tr '>' '\n' | grep -m1 "$1" | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/'); [ -n "$P" ] || { echo "não achei: $1"; return 0; }; set -- $P; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); sleep 3; }
toca "Li e aceito"; adb exec-out screencap -p > dist/emulador-vila.png || true
toca "Jogar fase"; adb exec-out screencap -p > dist/emulador-fase.png || true
adb logcat -b crash -d | grep -A15 "Process: br.com.portoprisma.jogo" && { echo "::error::O app travou no emulador"; exit 1; }
[ "${ok:-}" = 1 ] || { adb logcat -d | grep -iE "chromium|PortoPrisma" | tail -30; echo "::error::O jogo não carregou no emulador"; exit 1; }
adb shell pidof br.com.portoprisma.jogo
echo passou > dist/emulador.txt
echo "jogo abriu no emulador"

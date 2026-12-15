#!/bin/bash
set -euxo pipefail
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
adb start-server
ls -l /dev/kvm
emulator -accel-check
echo no | avdmanager create avd --force --name radar --package 'system-images;android-35;google_apis;x86_64' --device pixel_6 --path "$ANDROID_AVD_HOME/radar.avd"
test -f "$ANDROID_AVD_HOME/radar.avd/config.ini"
printf 'avd.ini.encoding=UTF-8\npath=%s/radar.avd\ntarget=android-35\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/radar.ini"
emulator -list-avds
"$ANDROID_HOME/emulator/emulator" -avd radar -no-window -gpu swiftshader -no-metrics -cores 2 -memory 2048 -noaudio -no-snapshot -no-boot-anim -camera-back none > /tmp/avd.log 2>&1 &
pid=$!
trap 'tail -40 /tmp/avd.log; timeout 8 adb logcat -b crash -d > crash.log || true; tail -30 crash.log; timeout 5 adb emu kill || true' EXIT
for i in {1..70}; do
    kill -0 "$pid" || exit 1
    if timeout 4 adb get-state 2>/dev/null | grep -q device; then break; fi
    sleep 2
done
timeout 15 adb wait-for-device
timeout 240 bash -c 'until adb shell getprop sys.boot_completed | grep -q 1; do sleep 2; done'
adb shell input keyevent 82
timeout 60 adb install releases/OlympRadar-debug.apk
adb shell cmd connectivity airplane-mode enable
adb shell am start -W -n pro.radar.study/.MainActivity
wait_for_text(){
    for i in {1..12}; do
        timeout 12 adb shell uiautomator dump /sdcard/ui.xml > /dev/null || true
        adb pull /sdcard/ui.xml ui.xml 2>/dev/null || true
        if grep -q "$1" ui.xml; then return; fi
        sleep 2
    done
    cat ui.xml | head -c 900
    return 1
}
wait_for_text 'Библиотека'
adb exec-out screencap -p > catalog.png
wait_for_text 'Равновесие рынка'
tap_text(){
    wait_for_text "$1"
    read -r x y < <(python3 - "$1" <<'PY'
import sys,re,xml.etree.ElementTree as ET
for node in ET.parse("ui.xml").iter():
    if sys.argv[1] in node.get("text","") or sys.argv[1] in node.get("content-desc",""):
        a,b,c,d=map(int,re.findall(r'\d+',node.get("bounds")))
        print((a+c)//2,(b+d)//2)
        break
PY
)
    adb shell input tap "$x" "$y"
}
tap_text 'Равновесие рынка'
wait_for_text 'Страница'
adb exec-out screencap -p > lesson.png
adb shell input keyevent 4
wait_for_text 'Библиотека'
tap_text 'Задачи'
wait_for_text 'Числовой ответ'
wait_for_text 'Формула ·'
wait_for_text 'Налоговый клин'
adb exec-out screencap -p > practice.png
tap_text 'План'
wait_for_text 'Целевая олимпиада'
adb exec-out screencap -p > plan.png
adb shell pidof pro.radar.study

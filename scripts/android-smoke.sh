#!/bin/bash
set -euo pipefail
echo no | avdmanager create avd --force --name radar --package 'system-images;android-35;google_apis;x86_64' --device pixel_6
"$ANDROID_HOME/emulator/emulator" -avd radar -no-window -gpu swiftshader_indirect -noaudio -no-snapshot -no-boot-anim -camera-back none > /tmp/avd.log 2>&1 &
trap 'adb logcat -b crash -d > crash.log; tail -30 /tmp/avd.log; tail -30 crash.log; adb emu kill || true' EXIT
timeout 240 adb wait-for-device
timeout 240 bash -c 'until adb shell getprop sys.boot_completed | grep -q 1; do sleep 2; done'
adb shell input keyevent 82
adb install releases/OlympRadar-debug.apk
adb shell cmd connectivity airplane-mode enable
adb shell am start -W -n pro.radar.study/.MainActivity
wait_for_text(){
    for i in {1..12}; do
        adb shell uiautomator dump /sdcard/ui.xml > /dev/null || true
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
read -r x y < <(python3 - <<'PY'
import re,xml.etree.ElementTree as ET
for node in ET.parse("ui.xml").iter():
    if "Равновесие рынка" in node.get("text",""):
        a,b,c,d=map(int,re.findall(r'\d+',node.get("bounds")))
        print((a+c)//2,(b+d)//2)
        break
PY
)
adb shell input tap "$x" "$y"
wait_for_text 'Страница'
adb exec-out screencap -p > lesson.png
adb shell input keyevent 4
wait_for_text 'Библиотека'
adb shell pidof pro.radar.study

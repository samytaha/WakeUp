@echo off
rem Rebuilds WakeUp-Setup-1.2.0.exe from the two downloaded parts (keep all files in the same folder).
cd /d "%~dp0"
copy /b "WakeUp-Setup-1.2.0.exe.part0" + "WakeUp-Setup-1.2.0.exe.part1" "WakeUp-Setup-1.2.0.exe" >nul || (echo Could not join the parts - are both in this folder? & pause & exit /b 1)
echo Joined: WakeUp-Setup-1.2.0.exe
echo Expected SHA-256: 288d8c96d286904f394bd92e0cf83557bfc9a151d4e479d52946822c62b6b5e5
certutil -hashfile "WakeUp-Setup-1.2.0.exe" SHA256
pause

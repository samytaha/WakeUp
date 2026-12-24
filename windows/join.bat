@echo off
rem Rebuilds WakeUp-Setup-1.3.0.exe from the two downloaded parts (keep all files in the same folder).
cd /d "%~dp0"
copy /b "WakeUp-Setup-1.3.0.exe.part0" + "WakeUp-Setup-1.3.0.exe.part1" "WakeUp-Setup-1.3.0.exe" >nul || (echo Could not join the parts - are both in this folder? & pause & exit /b 1)
echo Joined: WakeUp-Setup-1.3.0.exe
echo Expected SHA-256: 371bbac7b73bd19bdaa33b80c4720e6d7c000f978aaea796e7e87f88a8da3cf2
certutil -hashfile "WakeUp-Setup-1.3.0.exe" SHA256
pause

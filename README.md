# WakeUp – direct downloads

This branch holds the Windows installer in the repository itself, for networks that block GitHub release downloads.
Source code lives on the `main` branch; the normal downloads are on the Releases page.

## Install / update WakeUp 1.3.0 on Windows

1. Download all three files from the `windows` folder (open each, then **Download raw file**):
   - `WakeUp-Setup-1.3.0.exe.part0`
   - `WakeUp-Setup-1.3.0.exe.part1`
   - `join.bat`
2. Put them in the same folder and double-click `join.bat`. It creates `WakeUp-Setup-1.3.0.exe` and prints its SHA-256.
   It should match `371bbac7b73bd19bdaa33b80c4720e6d7c000f978aaea796e7e87f88a8da3cf2`.
   (No .bat allowed? Run this in a Command Prompt in that folder instead:
   `copy /b WakeUp-Setup-1.3.0.exe.part0 + WakeUp-Setup-1.3.0.exe.part1 WakeUp-Setup-1.3.0.exe`)
3. Quit WakeUp (tray icon → Quit), then run `WakeUp-Setup-1.3.0.exe`.
   Your reminders, tags, settings and history are kept, and a backup is taken automatically on first launch.

The installer isn't code-signed, so SmartScreen may warn: *More info* → *Run anyway*.

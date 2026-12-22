# Easypod Companion

A simple, private, offline-first companion **Web App (PWA)** and **native Android app (APK v1.1.0)** for tracking Easypod™ auto-injector doses, rotating subcutaneous sites, monitoring Saizen® cartridge shelf life, charting growth measurements, and managing supplies.

> **Medical Disclaimer:** Independent companion tracking tool only. It does **not** connect to, configure, or control the Merck Easypod™ auto-injector, and does not provide medical advice or determine doses. Always follow your prescribing clinician's instructions and official device manual.

## Live Website (PWA) & APK Download
- **Live URL:** https://arunjay777.github.io/easypod-companion/
- Works on **Android, iPhone/iPad (Safari → Add to Home Screen), Windows, macOS, and Linux**
- **Direct APK Download:** https://arunjay777.github.io/easypod-companion/downloads/EasypodCompanion-debug.apk (`v1.1.0`, `minSdk 24` / Android 7.0+, `targetSdk 34` / Android 14)

## Repository Structure
- `index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js`, `icon.png` — Cross-platform PWA deployed via GitHub Pages
- `downloads/EasypodCompanion-debug.apk` — Signed Android APK (v1.1.0)
- `android/` — Full native Java Android source code and reproducible `build.sh`

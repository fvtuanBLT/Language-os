@echo off
rem Push the current code to the Language OS app on the phone (OTA, no reinstall).
rem Do NOT edit package.json scripts/app.json casually: they are part of the native fingerprint.
cd /d "%~dp0"
npx eas-cli@latest update --channel preview --platform android --environment preview --message "app update" --non-interactive

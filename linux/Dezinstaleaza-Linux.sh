#!/usr/bin/env bash
# Scoate DashDeck din meniu, din pornirea automata si sterge AppImage-ul. Setarile raman in ~/.config/xmb-launcher.
# Folosire:  bash linux/Dezinstaleaza-Linux.sh
set -euo pipefail
rm -f "$HOME/Applications/DashDeck.AppImage" \
      "$HOME/.local/share/applications/dashdeck.desktop" \
      "$HOME/.local/share/icons/hicolor/512x512/apps/dashdeck.png" \
      "$HOME/.config/autostart/dashdeck.desktop"
update-desktop-database "$HOME/.local/share/applications" >/dev/null 2>&1 || true
echo "DashDeck a fost dezinstalat. Setările au rămas în ~/.config/xmb-launcher (le ștergi manual dacă vrei)."

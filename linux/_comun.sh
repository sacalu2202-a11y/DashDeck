#!/usr/bin/env bash
# Functii comune pentru scripturile DashDeck de Linux (nu se ruleaza singur).
set -euo pipefail

RADACINA="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$RADACINA/windows"
NODE_DIR="$HOME/.local/node"

spune() { printf '\n\033[1;36m» %s\033[0m\n' "$*"; }
eroare() { printf '\n\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

# Node.js: cel din sistem, sau il descarcam in ~/.local/node (fara sudo).
asigura_node() {
  if [ -x "$NODE_DIR/bin/node" ]; then export PATH="$NODE_DIR/bin:$PATH"; fi
  if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then return; fi
  spune "Node.js lipsește. Îl descarc în $NODE_DIR (o singură dată, ~30 MB)..."
  command -v curl >/dev/null || eroare "Lipsește curl. Rulează: sudo apt install curl"
  local v tmp
  v="$(curl -fsSL https://nodejs.org/dist/index.json | python3 -c 'import json,sys; print([r["version"] for r in json.load(sys.stdin) if r["lts"]][0])')"
  tmp="$(mktemp -d)"
  curl -fL --progress-bar -o "$tmp/node.tar.xz" "https://nodejs.org/dist/$v/node-$v-linux-x64.tar.xz"
  (cd "$tmp" && curl -fsSL "https://nodejs.org/dist/$v/SHASUMS256.txt" | grep " node-$v-linux-x64.tar.xz\$" | sed "s# node-$v-linux-x64.tar.xz# node.tar.xz#" | sha256sum -c --quiet) || eroare "Descărcarea Node.js e coruptă. Încearcă din nou."
  mkdir -p "$NODE_DIR"
  tar -xJf "$tmp/node.tar.xz" -C "$NODE_DIR" --strip-components=1
  rm -rf "$tmp"
  export PATH="$NODE_DIR/bin:$PATH"
  spune "Node.js $(node -v) instalat."
}

# Pachetele (Electron etc.). Unele versiuni noi de npm nu dezarhiveaza Electron: il dezarhivam noi.
asigura_pachete() {
  cd "$APP"
  if [ ! -d node_modules/electron ] || [ ! -d node_modules/@material ]; then
    spune "Descarc componentele (prima dată durează câteva minute)..."
    npm install --no-fund --no-audit
  fi
  if [ ! -x node_modules/electron/dist/electron ]; then
    spune "Pregătesc Electron..."
    node node_modules/electron/install.js || true
    if [ ! -x node_modules/electron/dist/electron ]; then
      local ver zip
      ver="$(node -p 'require("./node_modules/electron/package.json").version')"
      zip="$(find "$HOME/.cache/electron" -name "electron-v$ver-linux-x64.zip" 2>/dev/null | head -1)"
      [ -n "$zip" ] || eroare "Nu am găsit Electron descărcat. Șterge folderul windows/node_modules și rulează din nou."
      command -v unzip >/dev/null || eroare "Lipsește unzip. Rulează: sudo apt install unzip"
      rm -rf node_modules/electron/dist && mkdir -p node_modules/electron/dist
      unzip -q "$zip" -d node_modules/electron/dist
      printf electron > node_modules/electron/path.txt
    fi
  fi
}

# Programe de sistem folosite de DashDeck. Nu sunt obligatorii, dar fara ele unele functii lipsesc.
verifica_unelte() {
  local lipsa=()
  command -v wmctrl >/dev/null || lipsa+=(wmctrl)       # revenirea in launcher, aducerea in fata
  command -v playerctl >/dev/null || lipsa+=(playerctl) # pauza / piesa urmatoare
  command -v nmcli >/dev/null || lipsa+=(network-manager)
  command -v gio >/dev/null || lipsa+=(libglib2.0-bin)
  if [ ${#lipsa[@]} -gt 0 ]; then
    printf '\n\033[1;33m! Lipsesc câteva programe opționale: %s\033[0m\n' "${lipsa[*]}"
    printf '  Le instalezi cu:  sudo apt install %s\n' "${lipsa[*]}"
  fi
}

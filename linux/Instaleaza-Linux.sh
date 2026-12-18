#!/usr/bin/env bash
# Instaleaza DashDeck pe Linux: construieste AppImage-ul, il pune in ~/Applications si il adauga in meniu.
# Folosire:  bash linux/Instaleaza-Linux.sh
source "$(dirname "${BASH_SOURCE[0]}")/_comun.sh"
DEST="$HOME/Applications"
asigura_node
asigura_pachete
cd "$APP"
spune "Testez codul..."
npm test --silent | tail -1
spune "Construiesc DashDeck (AppImage)..."
rm -rf dist
npx electron-builder --linux AppImage >/dev/null
IMG="$(ls dist/DashDeck-*-x86_64.AppImage | head -1)"
[ -f "$IMG" ] || eroare "Construirea a eșuat."

mkdir -p "$DEST" "$HOME/.local/share/applications" "$HOME/.local/share/icons/hicolor/512x512/apps"
cp "$IMG" "$DEST/DashDeck.AppImage"
chmod +x "$DEST/DashDeck.AppImage"
cp "$APP/build/icon.png" "$HOME/.local/share/icons/hicolor/512x512/apps/dashdeck.png"
cat > "$HOME/.local/share/applications/dashdeck.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=DashDeck
Comment=Launcher în stil consolă, controlat din controler
Exec="$DEST/DashDeck.AppImage"
Icon=dashdeck
Categories=Game;
Terminal=false
StartupWMClass=DashDeck
DESK
update-desktop-database "$HOME/.local/share/applications" >/dev/null 2>&1 || true

# Pornirea automata facuta din Setari indica spre AppImage: o actualizam daca exista.
AUTO="$HOME/.config/autostart/dashdeck.desktop"
if [ -f "$AUTO" ]; then sed -i "s#^Exec=.*#Exec=\"$DEST/DashDeck.AppImage\"#" "$AUTO"; fi

if ! (ldconfig -p 2>/dev/null || true) | grep 'libfuse.so.2' >/dev/null; then
  printf '\n\033[1;33m! AppImage are nevoie de libfuse2. Instalează-l cu:  sudo apt install libfuse2t64\033[0m\n'
fi
verifica_unelte
spune "Gata! DashDeck e în meniu (caută „DashDeck”) și în $DEST/DashDeck.AppImage"
echo "  Pornire automată: din DashDeck → Setări → Pornire și ieșire → Pornește odată cu calculatorul."

#!/usr/bin/env bash
# Porneste DashDeck direct din codul sursa (pentru testare). Cu --demo: jocuri inventate.
# Folosire:  bash linux/Porneste-DashDeck.sh          sau   bash linux/Porneste-DashDeck.sh --demo
source "$(dirname "${BASH_SOURCE[0]}")/_comun.sh"
asigura_node
asigura_pachete
verifica_unelte
cd "$APP"
exec ./node_modules/electron/dist/electron . "$@"

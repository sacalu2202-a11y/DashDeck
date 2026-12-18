'use strict';
// Mesaje de eroare pe intelesul oricui, in loc de texte tehnice.

function friendlyLaunchError(kind, err) {
  const msg = String((err && err.message) || err || '');
  const code = err && err.code;
  if (code === 'ENOENT' || /nu mai există|not found|cannot find|no such file/i.test(msg)) {
    return 'Fișierul nu a fost găsit. Poate a fost mutat sau dezinstalat. Rescanează lista din Setări.';
  }
  if (/740|elevation|requested operation requires/i.test(msg) || code === 'UNKNOWN') {
    return 'Programul cere drepturi de administrator. Pornește-l o dată manual din Windows, ca administrator.';
  }
  if (code === 'EACCES' || code === 'EPERM' || /access is denied|permission denied/i.test(msg)) {
    return 'Windows a refuzat accesul la acest program. Încearcă să-l pornești manual o dată.';
  }
  if (kind === 'steam') return 'Nu am putut deschide Steam. Verifică dacă Steam este instalat și pornit.';
  if (kind === 'epic') return 'Nu am putut deschide Epic Games Launcher. Verifică dacă este instalat.';
  if (kind === 'uwp') return 'Nu am putut porni aplicația din Windows. Încearcă să o pornești din meniul Start.';
  return 'Nu am putut porni elementul' + (msg ? ' (' + msg.slice(0, 120) + ')' : '') + '.';
}

module.exports = { friendlyLaunchError };

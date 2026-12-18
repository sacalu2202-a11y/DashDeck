'use strict';
// Ajutoare pentru "Joc curent": alegem un folder sigur al jocului si pregatim comanda PowerShell
// care numara sau opreste procesele pornite din acel folder. Nu atingem niciodata foldere de sistem.
const path = require('path');

function safeDir(dir, env) {
  if (typeof dir !== 'string' || !dir.trim()) return null;
  env = env || {};
  const d = path.win32.normalize(dir.trim()).replace(/[\\/]+$/, '');
  const m = /^([A-Za-z]:)\\(.+)$/.exec(d);
  if (!m) return null;                       // doar cai Windows complete, nu radacina unitatii
  const low = d.toLowerCase();
  const bad = [env.WINDIR, env.SystemRoot, env.ProgramFiles, env['ProgramFiles(x86)'], env.USERPROFILE, env.ProgramData, env.APPDATA, env.LOCALAPPDATA]
    .filter(Boolean).map(x => path.win32.normalize(x).replace(/[\\/]+$/, '').toLowerCase());
  if (bad.includes(low)) return null;        // folderul de sistem in sine
  if ([env.WINDIR, env.SystemRoot].filter(Boolean).some(x => low.startsWith(path.win32.normalize(x).replace(/[\\/]+$/, '').toLowerCase() + '\\'))) return null;
  if (m[2].split('\\').length < 2 && /^(windows|users|program files|program files \(x86\)|programdata)$/i.test(m[2])) return null;
  return d;
}

// mode: 'count' (afiseaza cate procese ruleaza) sau 'kill' (le opreste). Folderul vine prin variabila GD_DIR.
function psScript(mode) {
  const base =
    "$d=[IO.Path]::GetFullPath($env:GD_DIR).TrimEnd('\\')+'\\'; " +
    "$p=@(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ProcessId -ne $PID -and " +
    "$_.ExecutablePath.StartsWith($d,[StringComparison]::OrdinalIgnoreCase) -and " +
    "$_.Name -notmatch '^(steam|steamwebhelper|steamservice|explorer|epicgameslauncher|dashdeck|electron)\\.exe$' }); ";
  return mode === 'kill'
    ? base + "$p | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Write-Output $p.Count"
    : base +
      // numaram doar procesele cu fereastra: navigatoarele si alte aplicatii lasa procese ascunse in fundal dupa inchidere
      "if($p.Count -eq 0){Write-Output 0}else{ $w=@(Get-Process -Id ($p | ForEach-Object { $_.ProcessId }) -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }); Write-Output $w.Count }";
}

function minutesSince(ts, now) {
  return Math.max(0, Math.floor(((now || Date.now()) - ts) / 60000));
}

module.exports = { safeDir, psScript, minutesSince };

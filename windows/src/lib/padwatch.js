'use strict';
// "Panou in joc": ascultam controlerul chiar cand jocul e in fata. Un script PowerShell citeste
// controlerele (XInput pentru Xbox si DirectInput/winmm pentru DS4/DS3 prin DS4Windows) si scrie
// o linie de fiecare data cand se schimba butoanele. Aici sunt partile pure, testabile:
// parsarea liniilor, detectarea combinatiei si scriptul.

const XB = { A: 0x1000, Y: 0x8000, GUIDE: 0x0400 };

// Xbox: Guide + A sau Guide + Y
function xinputCombo(mask) {
  return !!(mask & XB.GUIDE) && !!(mask & (XB.A | XB.Y));
}
// DS4/DS3 (DirectInput): butoanele sunt numerotate de la 1: ✕ = 2, △ = 4, PS = 13
function dinputCombo(mask) {
  return !!(mask & (1 << 12)) && !!(mask & ((1 << 1) | (1 << 3)));
}

function parseLine(line) {
  const m = /^([XJ])(\d+):([0-9A-Fa-f]{1,8})$/.exec(String(line).trim());
  return m ? { kind: m[1], slot: Number(m[2]), mask: parseInt(m[3], 16) } : null;
}

// Combinatia se declanseaza o singura data, cand apare (nu cat timp o tii apasata).
function createWatcher(onCombo, onRaw) {
  const down = {};
  return {
    feed(line) {
      const p = parseLine(line);
      if (!p) return false;
      if (onRaw) onRaw(p);
      const key = p.kind + p.slot;
      const now = p.kind === 'X' ? xinputCombo(p.mask) : dinputCombo(p.mask);
      const was = !!down[key];
      down[key] = now;
      if (now && !was) { onCombo(p.kind === 'X' ? 'xbox' : 'ps'); return true; }
      return false;
    }
  };
}

// Scriptul PowerShell. Primeste: $sig (fisier-semnal) si astfel lucreaza:
// daca fisierul exista, il citeste (titlul ferestrei), il sterge si aduce acea fereastra in prim-plan.
const PS_SCRIPT = String.raw`param([string]$sig)
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class DD {
  [StructLayout(LayoutKind.Sequential)] public struct XS { public uint pk; public ushort b; public byte lt; public byte rt; public short lx; public short ly; public short rx; public short ry; }
  [DllImport("xinput1_4.dll", EntryPoint="#100")] static extern int Ex14(uint i, ref XS s);
  [DllImport("xinput1_3.dll", EntryPoint="#100")] static extern int Ex13(uint i, ref XS s);
  static int mode = 0;
  public static int XIn(uint i) {
    XS s = new XS(); int r;
    if (mode == 0 || mode == 14) { try { r = Ex14(i, ref s); mode = 14; return r == 0 ? (int)s.b : -1; } catch { mode = 13; } }
    try { r = Ex13(i, ref s); return r == 0 ? (int)s.b : -1; } catch { return -2; }
  }
  [StructLayout(LayoutKind.Sequential)] public struct JI { public uint size; public uint flags; public uint x; public uint y; public uint z; public uint r; public uint u; public uint v; public uint buttons; public uint bcount; public uint pov; public uint r1; public uint r2; }
  [DllImport("winmm.dll")] static extern int joyGetPosEx(uint id, ref JI info);
  public static long Joy(uint id) { JI j = new JI(); j.size = 52; j.flags = 0xFF; int r = joyGetPosEx(id, ref j); return r == 0 ? (long)j.buttons : -1; }
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  public static bool Focus(string title) {
    IntPtr h = FindWindow(null, title);
    if (h == IntPtr.Zero) return false;
    keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero);
    ShowWindow(h, 5);
    return SetForegroundWindow(h);
  }
}
"@
$last = @{}
while ($true) {
  for ($i = 0; $i -lt 4; $i++) {
    $v = [DD]::XIn($i); $h = if ($v -gt 0) { '{0:X}' -f $v } else { '0' }; $k = "X$i"
    $c = $last[$k]; if (-not $c) { $c = '0' }
    if ($c -ne $h) { $last[$k] = $h; Write-Output ($k + ':' + $h) }
  }
  for ($i = 0; $i -lt 16; $i++) {
    $v = [DD]::Joy($i); $h = if ($v -gt 0) { '{0:X}' -f $v } else { '0' }; $k = "J$i"
    $c = $last[$k]; if (-not $c) { $c = '0' }
    if ($c -ne $h) { $last[$k] = $h; Write-Output ($k + ':' + $h) }
  }
  if ($sig -and (Test-Path $sig)) {
    $t = (Get-Content -Raw $sig).Trim(); Remove-Item $sig
    $ok = [DD]::Focus($t); Write-Output ('F:' + $ok)
  }
  Start-Sleep -Milliseconds 70
}
`;

module.exports = { xinputCombo, dinputCombo, parseLine, createWatcher, PS_SCRIPT };

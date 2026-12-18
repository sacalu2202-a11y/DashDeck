'use strict';

// Tipuri de carcasa (SMBIOS) pentru laptop/notebook/tableta/2-in-1.
const PORTABLE = new Set([8, 9, 10, 11, 12, 14, 18, 21, 30, 31, 32]);
// Tipuri clar de desktop/server/mini-PC.
const FIXED = new Set([3, 4, 5, 6, 7, 13, 15, 16, 17, 23, 24, 35, 36]);

// info = { battery: bool, chassis: number[] }
// Un UPS conectat la un desktop poate aparea ca "baterie", asa ca tipul
// carcasei are prioritate; bateria decide doar cand carcasa nu e clara.
function isLaptopFrom(info) {
  if (!info) return false;
  const chassis = Array.isArray(info.chassis) ? info.chassis.map(Number) : [];
  if (chassis.some(c => PORTABLE.has(c))) return true;
  if (chassis.some(c => FIXED.has(c))) return false;
  return !!info.battery;
}

module.exports = { isLaptopFrom };

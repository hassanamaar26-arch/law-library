import type { Case, School, Solution } from './heirs';
import { solveSunni, type SunniOptions } from './sunni';
import { solveJafari } from './jafari';
import { solveIraqi, type IraqiOptions } from './iraqi';

export type SolveOptions = SunniOptions & IraqiOptions;

export function solve(c: Case, school: School, opts: SolveOptions = {}): Solution {
  if (school === 'sunni') return solveSunni(c, opts);
  if (school === 'jafari') return solveJafari(c);
  return solveIraqi(c, opts);
}

/** Comparison mode: the same case in the three schools. */
export function solveAll(c: Case, opts: SolveOptions = {}): Record<School, Solution> {
  return { sunni: solveSunni(c, opts), jafari: solveJafari(c), iraqi: solveIraqi(c, opts) };
}

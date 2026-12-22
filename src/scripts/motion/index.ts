// Entrada do chunk de movimento. O nome sai da pasta (`motion.<hash>.js`), como o
// carrossel: scripts/check-js-budget.mjs mede o chunk por esse nome.
import { start as startEngine } from "./engine";

export function start() {
  startEngine();
}

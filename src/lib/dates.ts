// Término depois do mês atual é previsão (formatura, por exemplo). "YYYY-MM" ordena
// como texto; término só com o ano ("2026") vale até dezembro daquele ano.
// `null` é "em andamento", não previsão.
export function isFutureMonth(end: string | null, now: string): boolean {
  if (end === null) return false;
  const lastMonth = /^\d{4}$/.test(end) ? `${end}-12` : end;
  return lastMonth > now;
}

// Mês corrente em UTC, "YYYY-MM". A página é estática: o valor é o do momento do
// build, e UTC evita que o fuso da máquina de build mude o mês na virada.
export function currentMonthUtc(): string {
  return new Date().toISOString().slice(0, 7);
}

const MINUTES_PER_UNIT = { m: 1, h: 60, d: 24 * 60 };
const MAX_MINUTES = 365 * MINUTES_PER_UNIT.d;

/** Converte `30m`, `26h` ou `8d` em minutos; `null` se for inválido. */
export function parseDuration(text: string): number | null {
  const match = /^([1-9]\d{0,5})([mhd])$/.exec(text.trim().toLowerCase());
  if (!match) {
    return null;
  }
  const minutes =
    Number(match[1]) *
    MINUTES_PER_UNIT[match[2] as keyof typeof MINUTES_PER_UNIT];
  return minutes <= MAX_MINUTES ? minutes : null;
}

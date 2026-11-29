/** An amount in euros as an answer writes it, whole, or "" where the site gives none. */
export function euros(amount: number | null): string {
  return amount === null || amount <= 0 ? '' : `${Math.round(amount)} €`
}

/** A price for a unit of what is sold, such as "5143 €/m²", cents kept under 100 € ("12.5 €/m²"), or "". */
export function perUnit(amount: number | null, unit: string): string {
  if (amount === null || amount <= 0) return ''
  const shown = amount >= 100 ? Math.round(amount) : Math.round(amount * 100) / 100
  return `${shown} €/${unit}`
}

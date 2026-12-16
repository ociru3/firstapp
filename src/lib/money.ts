// Money is always stored as integer cents to avoid floating-point errors.
export type Cents = number

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBRL(cents: Cents): string {
  return brl.format(cents / 100)
}

/** Formats with an explicit sign, e.g. "+ R$ 10,00" / "− R$ 10,00". */
export function formatSigned(cents: Cents): string {
  if (cents === 0) return formatBRL(0)
  return `${cents > 0 ? '+' : '−'} ${formatBRL(Math.abs(cents))}`
}

/**
 * Parses Brazilian-formatted input ("1.234,56", "R$ 10", "10,5") into cents.
 * Returns null when the text is not a valid non-negative amount.
 */
export function parseBRL(input: string): Cents | null {
  const cleaned = input.replace(/R\$/i, '').replace(/\s/g, '')
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(cleaned)) return null
  const [whole = '0', frac = ''] = cleaned.replace(/\./g, '').split(',')
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'))
}

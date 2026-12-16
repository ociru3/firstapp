import { describe, expect, it } from 'vitest'
import { formatBRL, formatSigned, parseBRL } from './money'

const norm = (s: string) => s.replace(/\s/g, ' ') // Intl uses a non-breaking space

describe('parseBRL', () => {
  it.each([
    ['10', 1000],
    ['10,5', 1050],
    ['10,50', 1050],
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['R$ 2.000', 200000],
    ['0,01', 1],
  ])('parses %s', (input, cents) => expect(parseBRL(input)).toBe(cents))

  it.each(['', 'abc', '10,555', '1.23,45', '-5', '10.5'])('rejects %s', (input) =>
    expect(parseBRL(input)).toBeNull(),
  )
})

describe('formatting', () => {
  it('formats cents as reais', () => expect(norm(formatBRL(123456))).toBe('R$ 1.234,56'))
  it('adds a sign', () => {
    expect(norm(formatSigned(500))).toBe('+ R$ 5,00')
    expect(norm(formatSigned(-500))).toBe('− R$ 5,00')
  })
})

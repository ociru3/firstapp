import { describe, expect, it } from 'vitest'
import {
  PIX_DAILY_LIMIT,
  PixError,
  createSeed,
  detectPixKeyType,
  isValidCpf,
  pixLimitLeft,
  sendPix,
  type BankState,
  type PixRequest,
} from './bank'

const now = new Date('2026-12-15T12:00:00')

function state(corrente: number, poupanca = 0): BankState {
  return {
    accounts: [
      { id: 'corrente', name: 'Conta corrente', agency: '0001', number: '1', balance: corrente },
      { id: 'poupanca', name: 'Poupança', agency: '0001', number: '2', balance: poupanca },
    ],
    transactions: [],
  }
}

const req = (amount: number, over: Partial<PixRequest> = {}): PixRequest => ({
  fromAccountId: 'corrente',
  key: 'ana@example.com',
  amount,
  description: '',
  recipientName: 'Ana Ribeiro',
  ...over,
})

function codeOf(fn: () => unknown) {
  try {
    fn()
  } catch (e) {
    return e instanceof PixError ? e.code : 'other'
  }
  return 'no error'
}

describe('Pix keys', () => {
  it('validates CPF check digits', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true)
    expect(isValidCpf('529.982.247-26')).toBe(false)
    expect(isValidCpf('111.111.111-11')).toBe(false)
  })

  it.each([
    ['529.982.247-25', 'cpf'],
    ['52998224725', 'cpf'],
    ['ana@example.com', 'email'],
    ['(11) 98765-4321', 'telefone'],
    ['+55 11 98765-4321', 'telefone'],
    ['123e4567-e89b-12d3-a456-426614174000', 'aleatoria'],
  ])('detects %s as %s', (key, type) => expect(detectPixKeyType(key)).toBe(type))

  it.each(['', 'ana@', '12345', '529.982.247-26', '(11) 8765-4321'])('rejects %s', (key) =>
    expect(detectPixKeyType(key)).toBeNull(),
  )
})

describe('sendPix', () => {
  it('debits the source account and records the transaction', () => {
    const before = state(100_00)
    const { state: after, transaction } = sendPix(before, req(30_00, { description: 'almoço' }), now, 't1')
    expect(after.accounts[0]!.balance).toBe(70_00)
    expect(after.accounts[1]!.balance).toBe(0)
    expect(transaction).toMatchObject({ amount: -30_00, kind: 'pix_out', description: 'Ana Ribeiro · almoço' })
    expect(after.transactions[0]).toBe(transaction)
    expect(before.accounts[0]!.balance).toBe(100_00) // input not mutated
  })

  it('rejects amounts above the balance', () =>
    expect(codeOf(() => sendPix(state(10_00), req(10_01), now, 'x'))).toBe('saldo_insuficiente'))

  it('allows sending the exact balance', () =>
    expect(sendPix(state(10_00), req(10_00), now, 'x').state.accounts[0]!.balance).toBe(0))

  it('rejects zero, negative and fractional amounts', () => {
    for (const a of [0, -1, 1.5]) expect(codeOf(() => sendPix(state(100), req(a), now, 'x'))).toBe('valor_invalido')
  })

  it('rejects invalid keys', () =>
    expect(codeOf(() => sendPix(state(100_00), req(1_00, { key: 'nope' }), now, 'x'))).toBe('chave_invalida'))

  it('enforces the daily limit across transfers made today', () => {
    let s = state(20_000_00)
    s = sendPix(s, req(PIX_DAILY_LIMIT - 1_00), now, 'a').state
    expect(pixLimitLeft(s, now)).toBe(1_00)
    expect(codeOf(() => sendPix(s, req(1_01), now, 'b'))).toBe('limite_diario')
    // A new day resets the limit.
    const tomorrow = new Date('2026-12-16T09:00:00')
    expect(pixLimitLeft(s, tomorrow)).toBe(PIX_DAILY_LIMIT)
  })
})

describe('createSeed', () => {
  it('derives balances that match the history', () => {
    const seed = createSeed(now)
    const corrente = seed.accounts.find((a) => a.id === 'corrente')!
    const sum = seed.transactions.filter((t) => t.accountId === 'corrente').reduce((s, t) => s + t.amount, 0)
    expect(corrente.balance).toBe(1_204_33 + sum)
    expect(corrente.balance).toBeGreaterThan(0)
    expect(pixLimitLeft(seed, now)).toBe(PIX_DAILY_LIMIT)
  })
})

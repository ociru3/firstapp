import type { Cents } from './money'

// ---------- Types ----------

export type AccountId = 'corrente' | 'poupanca'

export interface Account {
  id: AccountId
  name: string
  agency: string
  number: string
  balance: Cents
}

export type TransactionKind = 'pix_in' | 'pix_out' | 'card' | 'bill' | 'salary' | 'yield'

export interface Transaction {
  id: string
  accountId: AccountId
  /** ISO 8601 timestamp */
  date: string
  description: string
  kind: TransactionKind
  /** Positive = money in, negative = money out */
  amount: Cents
}

export interface BankState {
  accounts: Account[]
  transactions: Transaction[]
}

export const KIND_LABEL: Record<TransactionKind, string> = {
  pix_in: 'Pix recebido',
  pix_out: 'Pix enviado',
  card: 'Cartão de débito',
  bill: 'Pagamento de conta',
  salary: 'Salário',
  yield: 'Rendimento',
}

// ---------- Pix keys ----------

export type PixKeyType = 'cpf' | 'email' | 'telefone' | 'aleatoria'

export const PIX_KEY_LABEL: Record<PixKeyType, string> = {
  cpf: 'CPF',
  email: 'E-mail',
  telefone: 'Celular',
  aleatoria: 'Chave aleatória',
}

export function isValidCpf(input: string): boolean {
  const d = input.replace(/\D/g, '')
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const digit = (len: number) => {
    let sum = 0
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i)
    const r = (sum * 10) % 11
    return r === 10 ? 0 : r
  }
  return digit(9) === Number(d[9]) && digit(10) === Number(d[10])
}

/** Works out which kind of Pix key the text is, or null if it is not a valid key. */
export function detectPixKeyType(raw: string): PixKeyType | null {
  const key = raw.trim()
  if (!key) return null
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(key)) return 'email'
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) return 'aleatoria'
  // CPF: 11 digits, optionally formatted 000.000.000-00
  if (/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/.test(key) && isValidCpf(key)) return 'cpf'
  // Phone: optional +55, 2-digit area code, 9-digit mobile starting with 9
  const phone = key.replace(/[\s()+-]/g, '')
  if (/^(55)?[1-9]{2}9\d{8}$/.test(phone)) return 'telefone'
  return null
}

// ---------- Pix rules ----------

/** Maximum total of outgoing Pix per calendar day, across all accounts. */
export const PIX_DAILY_LIMIT: Cents = 5_000_00

export type PixErrorCode =
  | 'chave_invalida'
  | 'valor_invalido'
  | 'conta_invalida'
  | 'saldo_insuficiente'
  | 'limite_diario'

export class PixError extends Error {
  constructor(
    public code: PixErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'PixError'
  }
}

export interface PixRequest {
  fromAccountId: AccountId
  key: string
  amount: Cents
  description: string
  recipientName: string
}

function isSameLocalDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function pixSentToday(state: BankState, now: Date): Cents {
  return state.transactions
    .filter((t) => t.kind === 'pix_out' && isSameLocalDay(new Date(t.date), now))
    .reduce((sum, t) => sum - t.amount, 0)
}

export function pixLimitLeft(state: BankState, now: Date): Cents {
  return Math.max(0, PIX_DAILY_LIMIT - pixSentToday(state, now))
}

/**
 * Applies a Pix transfer. Pure: returns a new state and never mutates the input.
 * Throws PixError when a rule is broken.
 */
export function sendPix(
  state: BankState,
  req: PixRequest,
  now: Date,
  id: string,
): { state: BankState; transaction: Transaction } {
  if (!detectPixKeyType(req.key)) {
    throw new PixError('chave_invalida', 'A chave Pix não é um CPF, e-mail, celular ou chave aleatória válido.')
  }
  if (!Number.isInteger(req.amount) || req.amount <= 0) {
    throw new PixError('valor_invalido', 'Informe um valor maior que zero.')
  }
  const account = state.accounts.find((a) => a.id === req.fromAccountId)
  if (!account) throw new PixError('conta_invalida', 'Conta de origem não encontrada.')
  if (req.amount > account.balance) {
    throw new PixError('saldo_insuficiente', `Saldo insuficiente na ${account.name}.`)
  }
  if (req.amount > pixLimitLeft(state, now)) {
    throw new PixError('limite_diario', 'O valor passa do seu limite diário de Pix.')
  }

  const description = req.description.trim()
  const transaction: Transaction = {
    id,
    accountId: account.id,
    date: now.toISOString(),
    description: description ? `${req.recipientName} · ${description}` : req.recipientName,
    kind: 'pix_out',
    amount: -req.amount,
  }

  return {
    transaction,
    state: {
      accounts: state.accounts.map((a) =>
        a.id === account.id ? { ...a, balance: a.balance - req.amount } : a,
      ),
      transactions: [transaction, ...state.transactions],
    },
  }
}

// ---------- Demo data ----------

/**
 * Deterministic demo history covering the ~2 months before `now`.
 * Balances are derived from the history so they always add up.
 */
export function createSeed(now: Date): BankState {
  type Row = [daysAgo: number, hour: number, AccountId, TransactionKind, string, Cents]
  const rows: Row[] = [
    [1, 9, 'corrente', 'card', 'Padaria Pão de Ouro', -18_90],
    [1, 13, 'corrente', 'pix_in', 'Lucas Andrade · racha do almoço', 42_50],
    [2, 19, 'corrente', 'card', 'Supermercado Bom Preço', -312_47],
    [3, 8, 'corrente', 'bill', 'Enel · conta de luz', -187_32],
    [4, 21, 'corrente', 'pix_out', 'Marina Souza · presente', -150_00],
    [5, 12, 'corrente', 'card', 'Farmácia Vida', -64_80],
    [6, 7, 'poupanca', 'yield', 'Rendimento da poupança', 61_25],
    [6, 18, 'corrente', 'card', 'Posto Avenida', -220_00],
    [8, 10, 'corrente', 'bill', 'Vivo Fibra', -119_90],
    [9, 20, 'corrente', 'card', 'Cinema Center', -68_00],
    [10, 14, 'corrente', 'pix_in', 'Ana Ribeiro · aluguel da vaga', 250_00],
    [11, 11, 'corrente', 'card', 'Hortifruti da Esquina', -47_35],
    [12, 19, 'corrente', 'card', 'Restaurante Sabor Caseiro', -89_70],
    [14, 9, 'corrente', 'salary', 'Salário · Tecnoar Ltda', 6_850_00],
    [14, 10, 'corrente', 'bill', 'Condomínio Ed. Ipê', -780_00],
    [14, 10, 'corrente', 'pix_out', 'Transferência para poupança', -1_000_00],
    [14, 10, 'poupanca', 'pix_in', 'Transferência da conta corrente', 1_000_00],
    [16, 17, 'corrente', 'card', 'Livraria Cultura Viva', -94_90],
    [18, 8, 'corrente', 'bill', 'Sabesp · água', -96_14],
    [19, 22, 'corrente', 'card', 'Spotify', -21_90],
    [21, 12, 'corrente', 'card', 'Supermercado Bom Preço', -278_63],
    [23, 15, 'corrente', 'pix_out', 'Carlos Lima · conserto da bicicleta', -130_00],
    [25, 19, 'corrente', 'card', 'Pizzaria Forno a Lenha', -76_00],
    [27, 9, 'corrente', 'card', 'Padaria Pão de Ouro', -23_40],
    [29, 13, 'corrente', 'pix_in', 'Beatriz Nunes · reembolso', 85_00],
    [31, 10, 'corrente', 'bill', 'Enel · conta de luz', -171_08],
    [36, 7, 'poupanca', 'yield', 'Rendimento da poupança', 58_90],
    [38, 18, 'corrente', 'card', 'Posto Avenida', -205_00],
    [40, 10, 'corrente', 'bill', 'Vivo Fibra', -119_90],
    [42, 20, 'corrente', 'card', 'Supermercado Bom Preço', -341_12],
    [44, 9, 'corrente', 'salary', 'Salário · Tecnoar Ltda', 6_850_00],
    [44, 10, 'corrente', 'bill', 'Condomínio Ed. Ipê', -780_00],
    [47, 14, 'corrente', 'card', 'Farmácia Vida', -38_25],
    [50, 19, 'corrente', 'card', 'Restaurante Sabor Caseiro', -112_40],
    [53, 11, 'corrente', 'pix_out', 'Marina Souza · ingressos', -180_00],
    [56, 16, 'corrente', 'card', 'Hortifruti da Esquina', -52_10],
    [59, 9, 'corrente', 'bill', 'Sabesp · água', -91_77],
  ]

  const opening: Record<AccountId, Cents> = { corrente: 1_204_33, poupanca: 11_380_00 }

  const transactions: Transaction[] = rows.map(([daysAgo, hour, accountId, kind, description, amount], i) => {
    const d = new Date(now)
    d.setDate(d.getDate() - daysAgo)
    d.setHours(hour, (i * 17) % 60, 0, 0)
    return { id: `seed-${i}`, accountId, date: d.toISOString(), description, kind, amount }
  })

  const balanceOf = (id: AccountId) =>
    opening[id] + transactions.filter((t) => t.accountId === id).reduce((s, t) => s + t.amount, 0)

  return {
    accounts: [
      { id: 'corrente', name: 'Conta corrente', agency: '0001', number: '48213-7', balance: balanceOf('corrente') },
      { id: 'poupanca', name: 'Poupança', agency: '0001', number: '48213-7/500', balance: balanceOf('poupanca') },
    ],
    transactions,
  }
}

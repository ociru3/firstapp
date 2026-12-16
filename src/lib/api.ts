// A fake bank backend that lives in the browser's localStorage.
// Every call waits a little so loading states behave like a real API.
import { createSeed, detectPixKeyType, sendPix, type BankState, type PixKeyType, type PixRequest } from './bank'

const STORAGE_KEY = 'cofre:v1'
const LATENCY_MS = 350

const wait = (ms = LATENCY_MS) => new Promise((r) => setTimeout(r, ms))

function load(): BankState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as BankState
  } catch {
    // Corrupt data: fall through and start fresh.
  }
  const seed = createSeed(new Date())
  save(seed)
  return seed
}

function save(state: BankState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export async function fetchBank(): Promise<BankState> {
  await wait()
  return load()
}

const NAMES = [
  'Marina Souza', 'Lucas Andrade', 'Ana Ribeiro', 'Carlos Lima', 'Beatriz Nunes',
  'Rafael Costa', 'Juliana Prado', 'Pedro Almeida', 'Camila Rocha', 'Thiago Martins',
]

export interface PixRecipient {
  name: string
  keyType: PixKeyType
  bank: string
}

/** Pretends to look up who owns a Pix key (the real Pix directory is called DICT). */
export async function lookupPixKey(key: string): Promise<PixRecipient | null> {
  await wait(250)
  const keyType = detectPixKeyType(key)
  if (!keyType) return null
  let hash = 0
  for (const ch of key.trim().toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  const banks = ['Banco do Povo', 'Caixa Verde', 'Nubanco', 'Banco Horizonte']
  return { name: NAMES[hash % NAMES.length]!, keyType, bank: banks[hash % banks.length]! }
}

export async function postPix(req: PixRequest) {
  await wait(600)
  const result = sendPix(load(), req, new Date(), crypto.randomUUID())
  save(result.state)
  return result.transaction
}

export async function resetDemo(): Promise<void> {
  await wait(150)
  save(createSeed(new Date()))
}

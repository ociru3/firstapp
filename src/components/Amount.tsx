import { formatBRL, formatSigned, type Cents } from '../lib/money'
import { useHideBalance } from '../lib/hideBalance'

/** A money value. `signed` shows +/− and colours it as money in or out. */
export function Amount({ cents, signed = false, hideable = false }: { cents: Cents; signed?: boolean; hideable?: boolean }) {
  const hidden = useHideBalance()
  if (hideable && hidden) {
    return (
      <span className="num">
        <span aria-hidden="true">R$ ••••</span>
        <span className="visually-hidden">Saldo oculto</span>
      </span>
    )
  }
  const cls = signed ? (cents >= 0 ? 'num in' : 'num out') : 'num'
  return <span className={cls}>{signed ? formatSigned(cents) : formatBRL(cents)}</span>
}

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

export function formatWhen(iso: string, now = new Date()): string {
  const d = new Date(iso)
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = Math.round((today.getTime() - day.getTime()) / 86_400_000)
  const time = timeFmt.format(d)
  if (diff === 0) return `Hoje, ${time}`
  if (diff === 1) return `Ontem, ${time}`
  return `${dateFmt.format(d).replace('.', '')}, ${time}`
}

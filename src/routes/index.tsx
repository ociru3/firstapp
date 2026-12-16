import { Link, createFileRoute } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Cedula } from '../components/Cedula'
import { Amount, formatWhen } from '../components/Amount'
import { PIX_DAILY_LIMIT, pixLimitLeft } from '../lib/bank'
import { bankQuery } from '../lib/queries'
import { setHideBalance, useHideBalance } from '../lib/hideBalance'

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(bankQuery),
  component: Home,
})

function greeting(now: Date) {
  const h = now.getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

function Home() {
  const { data } = useSuspenseQuery(bankQuery)
  const hidden = useHideBalance()
  const now = new Date()
  const total = data.accounts.reduce((s, a) => s + a.balance, 0)
  const recent = data.transactions.slice(0, 6)
  const limitLeft = pixLimitLeft(data, now)

  return (
    <>
      <div className="page-head">
        <h1>{greeting(now)}</h1>
      </div>

      <Cedula>
        <div className="cedula-top">
          <p className="cedula-label">Saldo em todas as contas</p>
          <button
            type="button"
            className="eye-button"
            aria-pressed={hidden}
            onClick={() => setHideBalance(!hidden)}
          >
            {hidden ? 'Mostrar saldo' : 'Ocultar saldo'}
          </button>
        </div>
        <p className="cedula-amount">
          <Amount cents={total} hideable />
        </p>
        <div className="cedula-top">
          <div className="cedula-accounts">
            {data.accounts.map((a) => (
              <span key={a.id}>
                {a.name}
                <strong>
                  <Amount cents={a.balance} hideable />
                </strong>
              </span>
            ))}
          </div>
          <p className="cedula-serial" aria-label="Agência e conta">
            AG 0001
            <br />
            CC 48213-7
          </p>
        </div>
      </Cedula>

      <div className="actions">
        <Link to="/pix" className="btn">
          Fazer um Pix
        </Link>
        <Link to="/extrato" className="btn btn-quiet">
          Ver extrato
        </Link>
      </div>

      <div className="home-grid">
        <section aria-labelledby="recent">
          <div className="section-head">
            <h2 id="recent">Últimas movimentações</h2>
            <Link to="/extrato" className="muted">
              Ver todas
            </Link>
          </div>
          <ul className="ledger">
            {recent.map((t) => (
              <li key={t.id}>
                <span>{t.description}</span>
                <span className="amount">
                  <Amount cents={t.amount} signed />
                </span>
                <span className="when">{formatWhen(t.date, now)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="accounts">
          <h2 id="accounts" className="section-head">
            Suas contas
          </h2>
          <div className="account-list">
            {data.accounts.map((a) => (
              <div className="account" key={a.id}>
                <div>
                  {a.name}
                  <br />
                  <small>
                    Agência {a.agency}, conta {a.number}
                  </small>
                </div>
                <Amount cents={a.balance} hideable />
              </div>
            ))}
          </div>

          <div className="limit">
            <h2>Limite de Pix hoje</h2>
            <div
              className="meter"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={PIX_DAILY_LIMIT / 100}
              aria-valuenow={limitLeft / 100}
              aria-label="Limite de Pix disponível hoje"
            >
              <span style={{ width: `${(limitLeft / PIX_DAILY_LIMIT) * 100}%` }} />
            </div>
            <p className="muted">
              <Amount cents={limitLeft} /> disponíveis de <Amount cents={PIX_DAILY_LIMIT} />. O limite renova à meia-noite.
            </p>
          </div>
        </section>
      </div>
    </>
  )
}

import { useEffect, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { useForm, useStore } from '@tanstack/react-form'
import { z } from 'zod'
import { Amount } from '../components/Amount'
import { IconSeal } from '../components/Icons'
import { lookupPixKey, type PixRecipient } from '../lib/api'
import {
  PIX_DAILY_LIMIT,
  PIX_KEY_LABEL,
  PixError,
  detectPixKeyType,
  pixLimitLeft,
  type AccountId,
  type Transaction,
} from '../lib/bank'
import { formatBRL, parseBRL } from '../lib/money'
import { bankQuery, useSendPix } from '../lib/queries'

export const Route = createFileRoute('/pix')({
  loader: ({ context }) => context.queryClient.ensureQueryData(bankQuery),
  component: PixPage,
})

type Step =
  | { name: 'form' }
  | { name: 'review'; recipient: PixRecipient; amount: number }
  | { name: 'done'; recipient: PixRecipient; transaction: Transaction }

/** Field errors can be strings or Standard Schema issues ({ message }). */
function errorText(errors: unknown[]): string | undefined {
  const first = errors.find(Boolean)
  if (!first) return undefined
  return typeof first === 'string' ? first : (first as { message?: string }).message
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return v
}

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
}

function PixPage() {
  const { data } = useSuspenseQuery(bankQuery)
  const sendPix = useSendPix()
  const [step, setStep] = useState<Step>({ name: 'form' })
  const [submitError, setSubmitError] = useState<string | null>(null)
  const limitLeft = pixLimitLeft(data, new Date())

  const form = useForm({
    defaultValues: {
      fromAccountId: 'corrente' as AccountId,
      key: '',
      amount: '',
      description: '',
    },
    onSubmit: async ({ value }) => {
      setSubmitError(null)
      const recipient = await lookupPixKey(value.key)
      if (!recipient) {
        setSubmitError('Não encontramos essa chave Pix. Confira e tente de novo.')
        return
      }
      setStep({ name: 'review', recipient, amount: parseBRL(value.amount)! })
    },
  })

  const values = useStore(form.store, (s) => s.values)
  const account = data.accounts.find((a) => a.id === values.fromAccountId)!

  // Show who owns the key while the person types, like real banking apps do.
  const debouncedKey = useDebounced(values.key.trim(), 400)
  const keyIsValid = detectPixKeyType(debouncedKey) !== null
  const recipientQuery = useQuery({
    queryKey: ['pix-key', debouncedKey],
    queryFn: () => lookupPixKey(debouncedKey),
    enabled: keyIsValid,
    staleTime: Infinity,
  })

  function validateAmount(value: string): string | undefined {
    const cents = parseBRL(value)
    if (!value.trim()) return 'Informe o valor.'
    if (cents === null) return 'Use só números, como 150,00.'
    if (cents <= 0) return 'O valor precisa ser maior que zero.'
    const from = data.accounts.find((a) => a.id === form.getFieldValue('fromAccountId'))!
    if (cents > from.balance) return `Saldo insuficiente. Disponível na ${from.name}: ${formatBRL(from.balance)}.`
    if (cents > limitLeft) return `Passa do seu limite de Pix hoje. Disponível: ${formatBRL(limitLeft)}.`
    return undefined
  }

  // Show a field's error only once the person has left it or tried to continue.
  const showError = (meta: { isBlurred: boolean }) => meta.isBlurred || form.state.submissionAttempts > 0

  async function confirmSend() {
    if (step.name !== 'review') return
    setSubmitError(null)
    try {
      const transaction = await sendPix.mutateAsync({
        fromAccountId: values.fromAccountId,
        key: values.key,
        amount: step.amount,
        description: values.description,
        recipientName: step.recipient.name,
      })
      setStep({ name: 'done', recipient: step.recipient, transaction })
    } catch (e) {
      setSubmitError(e instanceof PixError ? e.message : 'O Pix não foi enviado. Tente de novo em instantes.')
    }
  }

  function startOver() {
    form.reset()
    setSubmitError(null)
    setStep({ name: 'form' })
  }

  // ---------- Step 3: receipt ----------
  if (step.name === 'done') {
    const t = step.transaction
    return (
      <>
        <div className="page-head">
          <h1>Pix enviado</h1>
        </div>
        <div className="pix-layout">
          <section className="receipt receipt-done" aria-labelledby="receipt-title">
            <div className="recipient">
              <IconSeal />
              <h2 id="receipt-title">Comprovante de Pix</h2>
            </div>
            <p className="receipt-amount">
              <Amount cents={-t.amount} />
            </p>
            <dl>
              <dt>Para</dt>
              <dd>{step.recipient.name}</dd>
              <dt>Banco</dt>
              <dd>{step.recipient.bank}</dd>
              <dt>Chave</dt>
              <dd>{values.key}</dd>
              <dt>Saiu da</dt>
              <dd>{account.name}</dd>
              <dt>Data</dt>
              <dd>{new Date(t.date).toLocaleString('pt-BR')}</dd>
              {values.description && (
                <>
                  <dt>Mensagem</dt>
                  <dd>{values.description}</dd>
                </>
              )}
              <dt>Autenticação</dt>
              <dd className="num">{t.id.slice(0, 18).toUpperCase()}</dd>
            </dl>
            <div className="actions">
              <button type="button" className="btn" onClick={startOver}>
                Fazer outro Pix
              </button>
              <Link to="/extrato" className="btn btn-quiet">
                Ver no extrato
              </Link>
            </div>
          </section>
        </div>
      </>
    )
  }

  // ---------- Step 2: review ----------
  if (step.name === 'review') {
    const after = account.balance - step.amount
    return (
      <>
        <div className="page-head">
          <h1>Revise o Pix</h1>
        </div>
        <div className="pix-layout">
          <section className="receipt" aria-label="Resumo do Pix">
            <div className="recipient">
              <span className="avatar" aria-hidden="true">
                {initials(step.recipient.name)}
              </span>
              <div>
                <strong>{step.recipient.name}</strong>
                <br />
                <span className="muted">
                  {step.recipient.bank}, chave {PIX_KEY_LABEL[step.recipient.keyType].toLowerCase()}
                </span>
              </div>
            </div>
            <p className="receipt-amount">
              <Amount cents={step.amount} />
            </p>
            <dl>
              <dt>Sai da</dt>
              <dd>{account.name}</dd>
              <dt>Saldo depois do Pix</dt>
              <dd>
                <Amount cents={after} />
              </dd>
              {values.description && (
                <>
                  <dt>Mensagem</dt>
                  <dd>{values.description}</dd>
                </>
              )}
            </dl>
            {submitError && (
              <p className="alert" role="alert">
                {submitError}
              </p>
            )}
            <div className="actions">
              <button
                type="button"
                className="btn"
                onClick={confirmSend}
                aria-disabled={sendPix.isPending}
                disabled={sendPix.isPending}
              >
                {sendPix.isPending ? 'Enviando Pix…' : 'Enviar Pix'}
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => setStep({ name: 'form' })}
                disabled={sendPix.isPending}
              >
                Voltar e editar
              </button>
            </div>
          </section>
        </div>
      </>
    )
  }

  // ---------- Step 1: form ----------
  return (
    <>
      <div className="page-head">
        <h1>Fazer um Pix</h1>
      </div>
      <div className="pix-layout">
        <form
          className="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <form.Field
            name="key"
            validators={{
              onBlur: z
                .string()
                .trim()
                .min(1, 'Informe a chave Pix de quem vai receber.')
                .refine((k) => detectPixKeyType(k) !== null, 'Use um CPF, e-mail, celular com DDD ou chave aleatória.'),
            }}
          >
            {(field) => {
              const error = showError(field.state.meta) ? errorText(field.state.meta.errors) : undefined
              const recipient = keyIsValid && debouncedKey === field.state.value.trim() ? recipientQuery.data : null
              return (
                <div className="field">
                  <label htmlFor={field.name}>Chave Pix</label>
                  <input
                    id={field.name}
                    className="input"
                    autoComplete="off"
                    placeholder="CPF, e-mail, celular ou chave aleatória"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    aria-invalid={!!error}
                    aria-describedby={`${field.name}-msg`}
                  />
                  <div id={`${field.name}-msg`} aria-live="polite">
                    {error ? (
                      <p className="error">{error}</p>
                    ) : recipient ? (
                      <div className="recipient">
                        <span className="avatar" aria-hidden="true">
                          {initials(recipient.name)}
                        </span>
                        <div>
                          <strong>{recipient.name}</strong>
                          <br />
                          <span className="muted">{recipient.bank}</span>
                        </div>
                      </div>
                    ) : keyIsValid && recipientQuery.isFetching ? (
                      <p className="hint">Buscando o destinatário…</p>
                    ) : null}
                  </div>
                </div>
              )
            }}
          </form.Field>

          <form.Field
            name="amount"
            validators={{
              // Re-check when the source account changes: balances differ.
              onChangeListenTo: ['fromAccountId'],
              onChange: ({ value }) => validateAmount(value),
              onBlur: ({ value }) => validateAmount(value),
            }}
          >
            {(field) => {
              const error = showError(field.state.meta) ? errorText(field.state.meta.errors) : undefined
              return (
                <div className="field">
                  <label htmlFor={field.name}>Valor</label>
                  <input
                    id={field.name}
                    className="input input-money"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="R$ 0,00"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    aria-invalid={!!error}
                    aria-describedby={`${field.name}-msg`}
                  />
                  <p id={`${field.name}-msg`} className={error ? 'error' : 'hint'}>
                    {error ?? (
                      <>
                        Disponível na {account.name}: <Amount cents={account.balance} />
                      </>
                    )}
                  </p>
                </div>
              )
            }}
          </form.Field>

          <form.Field name="fromAccountId">
            {(field) => (
              <div className="field">
                <label htmlFor={field.name}>Pagar com</label>
                <select
                  id={field.name}
                  className="select"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value as AccountId)}
                >
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatBRL(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </form.Field>

          <form.Field
            name="description"
            validators={{ onChange: z.string().max(140, 'Use no máximo 140 caracteres.') }}
          >
            {(field) => {
              const error = errorText(field.state.meta.errors)
              return (
                <div className="field">
                  <label htmlFor={field.name}>
                    Mensagem <span className="muted">(opcional)</span>
                  </label>
                  <input
                    id={field.name}
                    className="input"
                    maxLength={160}
                    placeholder="Ex.: almoço de sexta"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    aria-invalid={!!error}
                  />
                  {error && <p className="error">{error}</p>}
                </div>
              )
            }}
          </form.Field>

          {submitError && (
            <p className="alert" role="alert">
              {submitError}
            </p>
          )}

          <form.Subscribe selector={(s) => s.isSubmitting}>
            {(isSubmitting) => (
              <div className="actions">
                <button type="submit" className="btn" disabled={isSubmitting}>
                  {isSubmitting ? 'Conferindo…' : 'Revisar Pix'}
                </button>
              </div>
            )}
          </form.Subscribe>
        </form>

        <aside className="aside-note">
          <h2>Seu limite de Pix hoje</h2>
          <p>
            <Amount cents={limitLeft} /> disponíveis de <Amount cents={PIX_DAILY_LIMIT} />. O limite vale para todas as
            suas contas e renova à meia-noite.
          </p>
          <h2>Antes de enviar</h2>
          <p>Confira o nome de quem vai receber. Um Pix enviado não pode ser cancelado pelo app.</p>
          <h2>Quer testar?</h2>
          <p>Experimente a chave 529.982.247-25 ou qualquer e-mail. Este é um banco de demonstração.</p>
        </aside>
      </div>
    </>
  )
}

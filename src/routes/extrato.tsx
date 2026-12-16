import { useMemo, useState } from 'react'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type PaginationState,
  type SortingState,
  type Updater,
} from '@tanstack/react-table'
import { z } from 'zod'
import { Amount, formatWhen } from '../components/Amount'
import { KIND_LABEL, type Transaction } from '../lib/bank'
import { bankQuery } from '../lib/queries'

// Filters live in the URL, so a filtered statement can be bookmarked or shared.
const searchSchema = z.object({
  busca: z.string().default('').catch(''),
  conta: z.enum(['todas', 'corrente', 'poupanca']).default('todas').catch('todas'),
  tipo: z.enum(['todos', 'entradas', 'saidas']).default('todos').catch('todos'),
  pagina: z.number().int().min(1).default(1).catch(1),
})

const SEARCH_DEFAULTS = { busca: '', conta: 'todas', tipo: 'todos', pagina: 1 } as const

export const Route = createFileRoute('/extrato')({
  validateSearch: searchSchema,
  // Keep the URL clean: leave out filters that are at their default value.
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  loader: ({ context }) => context.queryClient.ensureQueryData(bankQuery),
  component: Statement,
})

const PAGE_SIZE = 12

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { basic: sortFn_basic, text: sortFn_text },
})

const col = createColumnHelper<typeof features, Transaction>()
const ACCOUNT_NAME = { corrente: 'Corrente', poupanca: 'Poupança' } as const

const columns = col.columns([
  col.accessor('date', {
    header: 'Data',
    sortFn: 'basic', // ISO dates sort correctly as strings
    sortDescFirst: true,
    enableGlobalFilter: false,
    cell: (info) => formatWhen(info.getValue()),
  }),
  col.accessor((t) => `${t.description} ${KIND_LABEL[t.kind]}`, {
    id: 'description',
    header: 'Descrição',
    sortFn: 'text',
    cell: (info) => (
      <>
        {info.row.original.description}
        <div className="kind">{KIND_LABEL[info.row.original.kind]}</div>
      </>
    ),
  }),
  col.accessor('accountId', {
    header: 'Conta',
    enableSorting: false,
    enableGlobalFilter: false,
    cell: (info) => ACCOUNT_NAME[info.getValue()],
  }),
  col.accessor('amount', {
    header: 'Valor',
    sortFn: 'basic',
    sortDescFirst: true,
    enableGlobalFilter: false,
    cell: (info) => <Amount cents={info.getValue()} signed />,
  }),
])

const COL_CLASS: Record<string, string> = {
  date: 'col-date',
  accountId: 'col-account',
  amount: 'right',
}

function apply<T>(updater: Updater<T>, old: T): T {
  return typeof updater === 'function' ? (updater as (o: T) => T)(old) : updater
}

function Statement() {
  const { data } = useSuspenseQuery(bankQuery)
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const [sorting, setSorting] = useState<SortingState>([{ id: 'date', desc: true }])

  // Account and in/out filters are simple, so apply them before the table.
  const rows = useMemo(
    () =>
      data.transactions.filter(
        (t) =>
          (search.conta === 'todas' || t.accountId === search.conta) &&
          (search.tipo === 'todos' || (search.tipo === 'entradas' ? t.amount > 0 : t.amount < 0)),
      ),
    [data.transactions, search.conta, search.tipo],
  )

  const pagination: PaginationState = { pageIndex: search.pagina - 1, pageSize: PAGE_SIZE }

  const table = useTable(
    {
      features,
      columns,
      data: rows,
      globalFilterFn: 'includesString',
      autoResetPageIndex: false,
      state: { sorting, globalFilter: search.busca, pagination },
      onSortingChange: (u) => {
        setSorting((old) => apply(u, old))
        void navigate({ search: (s) => ({ ...s, pagina: 1 }), replace: true })
      },
      onPaginationChange: (u) => {
        const next = apply(u, pagination)
        void navigate({ search: (s) => ({ ...s, pagina: next.pageIndex + 1 }) })
      },
    },
    (state) => state,
  )

  const filtered = table.getFilteredRowModel().rows.map((r) => r.original)
  const totalIn = filtered.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0)
  const totalOut = filtered.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0)
  const pageCount = Math.max(1, table.getPageCount())

  const setFilter = (patch: Partial<z.infer<typeof searchSchema>>) =>
    navigate({ search: (s) => ({ ...s, ...patch, pagina: 1 }), replace: true })

  return (
    <>
      <div className="page-head">
        <h1>Extrato</h1>
      </div>

      <div className="filters" role="search">
        <div className="field search">
          <label htmlFor="busca">Buscar</label>
          <input
            id="busca"
            className="input"
            type="search"
            placeholder="Nome, loja ou tipo"
            value={search.busca}
            onChange={(e) => void setFilter({ busca: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="conta">Conta</label>
          <select
            id="conta"
            className="select"
            value={search.conta}
            onChange={(e) => void setFilter({ conta: e.target.value as 'todas' })}
          >
            <option value="todas">Todas</option>
            <option value="corrente">Conta corrente</option>
            <option value="poupanca">Poupança</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="tipo">Movimento</label>
          <select
            id="tipo"
            className="select"
            value={search.tipo}
            onChange={(e) => void setFilter({ tipo: e.target.value as 'todos' })}
          >
            <option value="todos">Entradas e saídas</option>
            <option value="entradas">Só entradas</option>
            <option value="saidas">Só saídas</option>
          </select>
        </div>
      </div>

      <div className="totals" aria-live="polite">
        <span>
          Entradas
          <strong>
            <Amount cents={totalIn} signed />
          </strong>
        </span>
        <span>
          Saídas
          <strong>
            <Amount cents={totalOut} signed />
          </strong>
        </span>
        <span>
          Movimentações
          <strong>{filtered.length}</strong>
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          <p>Nenhuma movimentação com esses filtros.</p>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => void navigate({ search: {}, replace: true })}
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <>
          <table className="statement">
            <caption className="visually-hidden">Movimentações da conta</caption>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted()
                    return (
                      <th
                        key={header.id}
                        className={COL_CLASS[header.column.id]}
                        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                      >
                        {header.column.getCanSort() ? (
                          <button type="button" onClick={header.column.getToggleSortingHandler()}>
                            <table.FlexRender header={header} />
                            <span aria-hidden="true">{sorted === 'asc' ? '↑' : sorted === 'desc' ? '↓' : ''}</span>
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className={COL_CLASS[cell.column.id]}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <nav className="pager" aria-label="Páginas do extrato">
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              Anterior
            </button>
            <span className="muted">
              Página {Math.min(search.pagina, pageCount)} de {pageCount}
            </span>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              Próxima
            </button>
          </nav>
        </>
      )}
    </>
  )
}

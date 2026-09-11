import { convert, type Currency } from '@/lib/finance/rates'
import type {
  Transaction,
  Category,
  BudgetLimit,
  HouseholdMember,
} from '@/lib/types'

/** Monto de una transacción expresado en la moneda de visualización. */
function toDisplay(t: Transaction, display: Currency): number {
  return convert(t.amount, t.currency, display)
}

/** Filtra las transacciones del mes calendario actual. */
export function currentMonth(txs: Transaction[]): Transaction[] {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  return txs.filter((t) => {
    const d = new Date(t.occurred_at)
    return d.getFullYear() === y && d.getMonth() === m
  })
}

/** KPIs: total gastos, total ingresos y balance neto en la moneda elegida. */
export function totals(txs: Transaction[], display: Currency) {
  let expenses = 0
  let income = 0
  for (const t of txs) {
    const v = toDisplay(t, display)
    if (t.type === 'expense') expenses += v
    else income += v
  }
  return { expenses, income, balance: income - expenses }
}

/** Desglose de GASTOS por categoría (para el donut). */
export function byCategory(
  txs: Transaction[],
  categories: Category[],
  display: Currency,
) {
  const catMap = new Map(categories.map((c) => [c.id, c]))
  const acc = new Map<string, number>()

  for (const t of txs) {
    if (t.type !== 'expense') continue
    const key = t.category_id ?? 'sin-categoria'
    acc.set(key, (acc.get(key) ?? 0) + toDisplay(t, display))
  }

  return Array.from(acc.entries())
    .map(([id, value]) => {
      const cat = catMap.get(id)
      return {
        id,
        name: cat?.name ?? 'Sin categoría',
        icon: cat?.icon ?? '📦',
        color: cat?.color ?? '#64748b',
        value: Math.round(value * 100) / 100,
      }
    })
    .sort((a, b) => b.value - a.value)
}

/** Serie diaria de ingresos vs gastos del mes (para el gráfico de barras/líneas). */
export function dailyIncomeExpense(txs: Transaction[], display: Currency) {
  const acc = new Map<string, { income: number; expense: number }>()

  for (const t of txs) {
    const day = new Date(t.occurred_at).toISOString().slice(0, 10)
    const cur = acc.get(day) ?? { income: 0, expense: 0 }
    const v = toDisplay(t, display)
    if (t.type === 'expense') cur.expense += v
    else cur.income += v
    acc.set(day, cur)
  }

  return Array.from(acc.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, v]) => ({
      day: day.slice(8), // "DD"
      date: day,
      income: Math.round(v.income * 100) / 100,
      expense: Math.round(v.expense * 100) / 100,
    }))
}

/** Modo Pareja: aporte/gasto por integrante + diferencia de saldo. */
export function byMember(
  txs: Transaction[],
  members: HouseholdMember[],
  display: Currency,
) {
  const rows = members.map((m) => {
    const mine = txs.filter((t) => t.user_id === m.user_id)
    const { expenses, income } = totals(mine, display)
    return {
      userId: m.user_id,
      name: m.full_name ?? 'Miembro',
      expenses,
      income,
    }
  })

  // Diferencia de lo aportado (gastos pagados) entre los dos primeros miembros.
  const [a, b] = rows
  const difference = a && b ? a.expenses - b.expenses : 0

  return { rows, difference }
}

/** Uso de presupuesto por categoría (mes actual) para las alertas de límites. */
export function budgetUsage(
  txs: Transaction[],
  budgets: BudgetLimit[],
  categories: Category[],
  display: Currency,
) {
  const catMap = new Map(categories.map((c) => [c.id, c]))

  return budgets.map((b) => {
    const spent = txs
      .filter((t) => t.type === 'expense' && t.category_id === b.category_id)
      .reduce((sum, t) => sum + toDisplay(t, display), 0)

    const limit = convert(b.amount_limit, b.currency, display)
    const pct = limit > 0 ? Math.min((spent / limit) * 100, 999) : 0
    const cat = catMap.get(b.category_id)

    return {
      id: b.id,
      category: cat?.name ?? 'Categoría',
      icon: cat?.icon ?? '📦',
      spent,
      limit,
      pct,
      status: pct >= 100 ? ('over' as const) : pct >= 80 ? ('warning' as const) : ('ok' as const),
    }
  })
}

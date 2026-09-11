'use client'

import { ArrowDownRight, ArrowUpRight, Wallet } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useCurrency } from '@/components/dashboard/currency-context'

interface Props {
  income: number
  expenses: number
  balance: number
}

export function KpiCards({ income, expenses, balance }: Props) {
  const { fmt } = useCurrency()

  const cards = [
    {
      title: 'Gastos del mes',
      value: fmt(expenses),
      icon: ArrowDownRight,
      accent: 'text-rose-500',
      ring: 'bg-rose-500/10',
    },
    {
      title: 'Ingresos del mes',
      value: fmt(income),
      icon: ArrowUpRight,
      accent: 'text-emerald-500',
      ring: 'bg-emerald-500/10',
    },
    {
      title: 'Balance neto',
      value: fmt(balance),
      icon: Wallet,
      accent: balance >= 0 ? 'text-emerald-500' : 'text-rose-500',
      ring: balance >= 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10',
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <Card key={c.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{c.title}</CardTitle>
            <span className={`rounded-full p-2 ${c.ring}`}>
              <c.icon className={`h-4 w-4 ${c.accent}`} />
            </span>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${c.accent}`}>{c.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

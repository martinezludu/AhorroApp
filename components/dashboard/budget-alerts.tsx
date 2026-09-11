'use client'

import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { useCurrency } from '@/components/dashboard/currency-context'
import { BudgetDialog } from '@/components/dashboard/budget-dialog'
import type { Category } from '@/lib/types'
import type { Currency } from '@/lib/finance/rates'

interface Usage {
  id: string
  category: string
  icon: string
  spent: number
  limit: number
  pct: number
  status: 'ok' | 'warning' | 'over'
}

const STATUS = {
  ok: { icon: CheckCircle2, badge: 'success' as const, bar: 'bg-emerald-500', label: 'En regla' },
  warning: { icon: AlertTriangle, badge: 'warning' as const, bar: 'bg-amber-500', label: 'Cerca del límite' },
  over: { icon: XCircle, badge: 'destructive' as const, bar: 'bg-rose-500', label: 'Excedido' },
}

export function BudgetAlerts({
  usage,
  categories,
  baseCurrency,
}: {
  usage: Usage[]
  categories: Category[]
  baseCurrency: Currency
}) {
  const { fmt } = useCurrency()

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle>Presupuestos por categoría</CardTitle>
        <BudgetDialog categories={categories} baseCurrency={baseCurrency} />
      </CardHeader>
      <CardContent className="space-y-5">
        {usage.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No definiste límites de presupuesto todavía.
          </p>
        ) : (
          usage.map((u) => {
            const s = STATUS[u.status]
            return (
              <div key={u.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <span>{u.icon}</span>
                    {u.category}
                  </span>
                  <Badge variant={s.badge} className="gap-1">
                    <s.icon className="h-3 w-3" />
                    {s.label}
                  </Badge>
                </div>
                <Progress value={Math.min(u.pct, 100)} indicatorClassName={s.bar} />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{fmt(u.spent)}</span>
                  <span>límite {fmt(u.limit)}</span>
                </div>
              </div>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}

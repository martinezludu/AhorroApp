'use client'

import * as React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatMoney } from '@/lib/finance/rates'
import type { Transaction, Category, HouseholdMember } from '@/lib/types'

interface Props {
  transactions: Transaction[]
  categories: Category[]
  members: HouseholdMember[]
}

export function RecentTransactions({ transactions, categories, members }: Props) {
  const [query, setQuery] = React.useState('')
  const [filter, setFilter] = React.useState<'all' | 'expense' | 'income'>('all')

  const catMap = React.useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const memberMap = React.useMemo(
    () => new Map(members.map((m) => [m.user_id, m.full_name ?? 'Miembro'])),
    [members],
  )

  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return transactions
      .filter((t) => (filter === 'all' ? true : t.type === filter))
      .filter((t) => {
        if (!q) return true
        const cat = catMap.get(t.category_id ?? '')?.name ?? ''
        return (
          (t.description ?? '').toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q)
        )
      })
      .slice(0, 50)
  }, [transactions, filter, query, catMap])

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>Transacciones recientes</CardTitle>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            placeholder="Buscar…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="sm:w-48"
          />
          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <TabsList>
              <TabsTrigger value="all">Todo</TabsTrigger>
              <TabsTrigger value="expense">Gastos</TabsTrigger>
              <TabsTrigger value="income">Ingresos</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Categoría</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Quién</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Monto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No hay transacciones que coincidan.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((t) => {
                const cat = catMap.get(t.category_id ?? '')
                return (
                  <TableRow key={t.id}>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <span>{cat?.icon ?? '📦'}</span>
                        <span>{cat?.name ?? 'Sin categoría'}</span>
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">
                      {t.description ?? '—'}
                    </TableCell>
                    <TableCell>{memberMap.get(t.user_id) ?? '—'}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {new Date(t.occurred_at).toLocaleDateString('es-AR', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </TableCell>
                    <TableCell className="text-right">
                      <span
                        className={
                          t.type === 'expense'
                            ? 'font-medium text-rose-500'
                            : 'font-medium text-emerald-500'
                        }
                      >
                        {t.type === 'expense' ? '-' : '+'}
                        {formatMoney(t.amount, t.currency)}
                      </span>
                      {t.source === 'whatsapp' && (
                        <Badge variant="secondary" className="ml-2">
                          WA
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

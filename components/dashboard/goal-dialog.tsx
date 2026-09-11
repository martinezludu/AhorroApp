'use client'

import * as React from 'react'
import { Plus } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CURRENCIES, type Currency } from '@/lib/finance/rates'
import { upsertGoal } from '@/app/dashboard/actions'

export function GoalDialog({ baseCurrency }: { baseCurrency: Currency }) {
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const [target, setTarget] = React.useState('')
  const [current, setCurrent] = React.useState('')
  const [currency, setCurrency] = React.useState<Currency>(baseCurrency)
  const [dueDate, setDueDate] = React.useState('')
  const [pending, start] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)

  function submit() {
    setError(null)
    if (!name || !target) {
      setError('Completá el nombre y el monto objetivo.')
      return
    }
    start(async () => {
      const res = await upsertGoal({
        name,
        targetAmount: Number(target),
        currentAmount: current ? Number(current) : 0,
        currency,
        dueDate: dueDate || null,
      })
      if (res?.error) setError(res.error)
      else {
        setOpen(false)
        setName('')
        setTarget('')
        setCurrent('')
        setDueDate('')
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" aria-label="Agregar meta de ahorro">
          <Plus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Meta de ahorro</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nombre</Label>
            <Input
              placeholder="Ej: Vacaciones 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="flex gap-2">
            <div className="flex-1 space-y-1.5">
              <Label>Objetivo</Label>
              <Input
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              />
            </div>
            <div className="flex-1 space-y-1.5">
              <Label>Ahorrado</Label>
              <Input
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </div>
            <div className="w-24 space-y-1.5">
              <Label>Moneda</Label>
              <Select value={currency} onValueChange={(v) => setCurrency(v as Currency)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Fecha límite (opcional)</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

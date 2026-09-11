'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Transaction } from '@/lib/types'

/**
 * Suscribe el dashboard a los cambios de `transactions` del hogar en tiempo
 * real vía WebSockets (Supabase Realtime). RLS ya limita las filas al hogar
 * del usuario; además filtramos por household_id para no recibir eventos ajenos.
 *
 * @param householdId  hogar activo del usuario
 * @param initial      transacciones cargadas en el servidor (evita flash vacío)
 */
export function useRealtimeTransactions(
  householdId: string | null,
  initial: Transaction[] = [],
) {
  const [transactions, setTransactions] = useState<Transaction[]>(initial)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!householdId) return
    const supabase = createClient()

    const channel = supabase
      .channel(`transactions:${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `household_id=eq.${householdId}`,
        },
        (payload) => {
          setTransactions((prev) => {
            switch (payload.eventType) {
              case 'INSERT': {
                const row = payload.new as Transaction
                if (prev.some((t) => t.id === row.id)) return prev
                return [row, ...prev]
              }
              case 'UPDATE': {
                const row = payload.new as Transaction
                return prev.map((t) => (t.id === row.id ? row : t))
              }
              case 'DELETE': {
                const old = payload.old as Transaction
                return prev.filter((t) => t.id !== old.id)
              }
              default:
                return prev
            }
          })
        },
      )
      .subscribe((status) => setConnected(status === 'SUBSCRIBED'))

    return () => {
      supabase.removeChannel(channel)
    }
  }, [householdId])

  return { transactions, connected }
}

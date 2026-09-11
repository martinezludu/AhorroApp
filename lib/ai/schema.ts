import { z } from 'zod'

/**
 * Contrato estricto que la IA debe devolver al interpretar un mensaje de
 * WhatsApp. Es la fuente de verdad: se usa tanto para forzar la salida de
 * Claude (structured output) como para validar antes de insertar en Supabase.
 */
export const TransactionSchema = z.object({
  // ¿Es un gasto o un ingreso?
  type: z.enum(['expense', 'income']),
  // Monto positivo en la moneda detectada.
  amount: z.number().positive(),
  // Moneda ISO soportada. Si no se detecta, el llamador aplica la del hogar.
  currency: z.enum(['ARS', 'USD', 'EUR']),
  // Categoría en lenguaje natural (ej. "Comida", "Transporte"). Se mapea
  // luego contra la tabla `categories` del hogar.
  category: z.string().min(1),
  // Descripción corta y legible de la transacción.
  description: z.string().min(1),
  // Confianza de la extracción [0..1]. Si es baja, conviene pedir confirmación.
  confidence: z.number().min(0).max(1),
})

export type ParsedTransaction = z.infer<typeof TransactionSchema>

/**
 * Resultado del parseo: o bien una transacción válida, o bien una señal de
 * que el mensaje no es una transacción (saludo, pregunta, etc.).
 */
export const ParseResultSchema = z.object({
  is_transaction: z.boolean(),
  transaction: TransactionSchema.nullable(),
  // Mensaje para responder al usuario cuando NO es una transacción o falta info.
  reply: z.string().nullable(),
})

export type ParseResult = z.infer<typeof ParseResultSchema>

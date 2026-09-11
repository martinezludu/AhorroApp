<div align="center">

# 💸 AhorroApp

### Tus finanzas por WhatsApp. Solo o en pareja. En tiempo real.

Registrá gastos e ingresos mandando un mensaje como se lo dirías a un amigo
(_"compré super por 15k"_). La IA lo entiende, lo categoriza y lo guarda.
Miralo todo al instante en un dashboard compartido.

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Groq](https://img.shields.io/badge/Groq-Llama%203.3%2070B-F55036?logo=meta&logoColor=white)](https://groq.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-Cloud%20API-25D366?logo=whatsapp&logoColor=white)](https://developers.facebook.com/docs/whatsapp)
[![Deploy](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

</div>

---

## ✨ Características

- 🗣️ **Registro por lenguaje natural** — texto (y audio*) por WhatsApp; la IA extrae monto, moneda, categoría y descripción.
- 🧠 **IA gratuita con Groq** — Llama 3.3 70B en modo JSON estricto, validado con Zod.
- ⚡ **Dashboard en tiempo real** — Supabase Realtime (WebSockets); los gastos aparecen sin recargar.
- 👫 **Modo Pareja** — dos números alimentan un hogar compartido; cálculo de quién aportó qué y saldo a equilibrar.
- 💱 **Multi-moneda** — ARS / USD / EUR con tipos de cambio en vivo y consolidación a la moneda elegida.
- 🎯 **Metas de ahorro y presupuestos** — barras de progreso y alertas cuando una categoría se pasa del límite.
- 🔮 **Insights financieros por IA** — resumen del mes, consejo personalizado y detección de gastos atípicos.
- 🔒 **Seguridad por diseño** — Row Level Security en Postgres: cada hogar solo ve sus datos.

<sub>* La transcripción de audio queda como extensión (ver Roadmap).</sub>

---

## 🏗️ Arquitectura

```mermaid
flowchart LR
    U["👤 Usuario<br/>(WhatsApp)"] -- "mensaje de texto/audio" --> META["📲 WhatsApp<br/>Cloud API (Meta)"]
    META -- "webhook POST" --> WH["🔗 Next.js API Route<br/>/api/webhook/whatsapp"]

    WH -- "teléfono → household_id" --> DB[("🗄️ Supabase<br/>PostgreSQL + RLS")]
    WH -- "texto + categorías" --> GROQ["🧠 Groq API<br/>Llama 3.3 70B<br/>JSON estricto"]
    GROQ -- "{type, amount, currency,<br/>category, description}" --> WH
    WH -- "INSERT transaction" --> DB
    WH -- "✅ confirmación" --> META --> U

    DB == "Realtime (WebSocket)" ==> DASH["📊 Dashboard<br/>Next.js + Recharts"]
    DASH -- "GET /api/insights" --> GROQ2["🔮 Groq · Insights"]
    GROQ2 --> DASH

    subgraph Vercel
        WH
        DASH
    end
    subgraph Supabase
        DB
    end
```

**Flujo en una línea:** WhatsApp → Webhook → Groq (NLP) → Supabase (insert) → Realtime → Dashboard.

---

## 🛠️ Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS 4, Shadcn UI, Recharts |
| Backend (BaaS) | Supabase — PostgreSQL, Auth, Realtime, Row Level Security |
| Bot | Next.js API Route + WhatsApp Cloud API (Meta) |
| IA / NLP | Groq API — `llama-3.3-70b-versatile` (JSON mode) |
| Tipos de cambio | open.er-api.com (con fallback estático) |
| Deploy | Vercel (app) + Supabase (DB) — **100% gratis** |

---

## 📁 Estructura del proyecto

```
AhorroApp/
├─ app/
│  ├─ api/
│  │  ├─ webhook/whatsapp/route.ts   # Webhook WhatsApp (GET verify + POST)
│  │  └─ insights/route.ts           # Análisis mensual por IA
│  ├─ dashboard/
│  │  ├─ page.tsx                     # Server Component (carga bajo RLS)
│  │  └─ actions.ts                   # Server Actions: upsert budgets / goals
│  ├─ layout.tsx · page.tsx · login/page.tsx
│  └─ globals.css                     # Tokens Shadcn (Tailwind v4)
├─ components/
│  ├─ dashboard/                      # KPIs, gráficos, modo pareja, insights, modales
│  └─ ui/                             # Primitivas Shadcn (card, dialog, select…)
├─ lib/
│  ├─ groq.ts                         # Parser de transacciones (WhatsApp → JSON)
│  ├─ insights.ts                     # Análisis financiero por IA
│  ├─ currency.ts                     # Tipos de cambio en vivo + conversión
│  ├─ ai/schema.ts                    # Contrato Zod de la transacción
│  ├─ finance/                        # rates, aggregations
│  ├─ hooks/use-realtime-transactions.ts
│  └─ supabase/                       # client, server, middleware, types
├─ supabase/migrations/0001_initial_schema.sql   # Esquema + RLS + Realtime + seed
├─ .env.example · middleware.ts · package.json
```

---

## 🚀 Puesta en marcha local

### 1. Clonar e instalar
```bash
git clone https://github.com/TU-USUARIO/ahorroapp.git
cd ahorroapp
npm install
```

### 2. Variables de entorno
```bash
cp .env.example .env.local
```
Completá las claves de Supabase, Groq y WhatsApp (ver secciones abajo).

### 3. Base de datos
```bash
npx supabase link --project-ref TU_REF
npx supabase db push          # aplica supabase/migrations/0001_initial_schema.sql
npm run types                 # (opcional) genera lib/supabase/types.ts
```

### 4. Correr
```bash
npm run dev                   # http://localhost:3000
```

---

## ☁️ Despliegue gratuito (Vercel + Supabase)

### Paso 1 — Supabase (gratis)
1. Creá un proyecto en [supabase.com](https://supabase.com) (plan Free).
2. **SQL Editor** → pegá y ejecutá `supabase/migrations/0001_initial_schema.sql`.
   (o `npx supabase db push` si linkeaste el proyecto).
3. **Database → Replication**: verificá que la publicación `supabase_realtime` incluya `transactions`.
4. **Project Settings → API**: copiá `URL`, `anon key` y `service_role key`.

### Paso 2 — Groq (gratis)
1. Entrá a [console.groq.com/keys](https://console.groq.com/keys) y creá una API key.
2. Groq tiene un tier gratuito generoso para `llama-3.3-70b-versatile`.

### Paso 3 — WhatsApp Cloud API (gratis para probar)
1. En [developers.facebook.com](https://developers.facebook.com) creá una app tipo **Business** y agregá **WhatsApp**.
2. Copiá `Phone number ID` y un `Access Token`.
3. En **Configuration → Webhook**, poné:
   - **Callback URL:** `https://TU-APP.vercel.app/api/webhook/whatsapp`
   - **Verify token:** el mismo valor que pongas en `WHATSAPP_VERIFY_TOKEN`.
   - Suscribite al campo **messages**.

### Paso 4 — Vercel (gratis)
1. Importá el repo en [vercel.com](https://vercel.com).
2. Cargá todas las variables de `.env.example` en **Settings → Environment Variables**.
3. **Deploy**. Vercel te da la URL pública que usás en el webhook de Meta.

### Paso 5 — Vincular tu WhatsApp
Registrate en la web, y en tu perfil agregá tu número en formato E.164 (`+549…`)
en la columna `whatsapp_phone`. Ya podés mandar: _"gasté 5000 en el super"_ 🎉

---

## 🔒 Modelo de seguridad (RLS)

Todas las tablas de negocio cuelgan de un `household_id` y tienen **Row Level
Security** activo. La pertenencia se valida con la función `is_household_member()`
(`SECURITY DEFINER`, evita recursión). Resultado: un usuario **solo** puede leer o
escribir datos de los hogares a los que pertenece — tanto desde la web como desde
la API. El webhook usa la `service_role key` (bypass RLS) porque actúa sin sesión,
pero siempre acota las operaciones al hogar resuelto por el teléfono.

---

## 🗺️ Roadmap

- [ ] Auth + onboarding (crear hogar, invitar pareja, vincular teléfono).
- [ ] Transcripción de audio (WhatsApp `audio` → speech-to-text → parser).
- [ ] Validación de firma `X-Hub-Signature-256` en el webhook.
- [ ] Tabla `fx_rates` cacheada por cron/Edge Function.
- [ ] Export a CSV / PDF e informes recurrentes.

---

## 📄 Licencia

MIT — usalo, forkealo y mejoralo libremente.

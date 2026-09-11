import Link from 'next/link'

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold">AhorroApp 💸</h1>
      <p className="text-lg text-muted-foreground">
        Registrá tus gastos por WhatsApp y miralos en tiempo real. Solo o en pareja.
      </p>
      <Link
        href="/dashboard"
        className="rounded-lg bg-primary px-5 py-2.5 font-medium text-primary-foreground"
      >
        Ir al Dashboard
      </Link>
    </main>
  )
}

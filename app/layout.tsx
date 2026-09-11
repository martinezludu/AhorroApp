import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AhorroApp',
  description: 'Finanzas personales y en pareja por WhatsApp + IA',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  )
}

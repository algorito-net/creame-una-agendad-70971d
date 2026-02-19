import type { Metadata } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/contexts/AuthContext'

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600', '700', '800'],
  style: ['normal', 'italic'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Agenda de Citas',
  description: 'Sistema de gestión de citas con notificaciones en tiempo real',
  keywords: ['agenda', 'citas', 'appointments', 'scheduler', 'notificaciones'],
  authors: [{ name: 'Agenda de Citas' }],
  viewport: 'width=device-width, initial-scale=1',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'hsl(220, 30%, 98%)' },
    { media: '(prefers-color-scheme: dark)', color: 'hsl(224, 71%, 4%)' },
  ],
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'Agenda de Citas',
    description: 'Sistema de gestión de citas con notificaciones en tiempo real',
    type: 'website',
    locale: 'es_ES',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="es"
      className={`${plusJakartaSans.variable} dark`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </head>
      <body
        className={`${plusJakartaSans.className} min-h-screen bg-background text-foreground antialiased`}
        suppressHydrationWarning
      >
        <AuthProvider>
          <div className="relative flex min-h-screen flex-col">
            <main className="flex-1">
              {children}
            </main>
          </div>
        </AuthProvider>
      </body>
    </html>
  )
}
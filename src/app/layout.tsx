import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });
import { ThemeProvider } from '@/lib/theme/context';
import { AuthProvider } from '@/lib/auth/auth-context';
import { SmoothScrollProvider } from '@/components/providers/SmoothScrollProvider';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://gocodar.vercel.app'),
  title: 'GoCodar - AI Development Workspace',
  description: 'Bring your own AI provider. We provide the workspace, skills, memory, execution and tools that turn it into a powerful development agent.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/icon-192.png',
  },
  openGraph: {
    title: 'GoCodar - AI Development Workspace',
    description: 'Your AI. Your code. Your agent. BYOK AI-powered development workspace.',
    url: 'https://gocodar.vercel.app',
    siteName: 'GoCodar',
    images: [{ url: '/logo.png', width: 1200, height: 630, alt: 'GoCodar Logo' }],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GoCodar - AI Development Workspace',
    description: 'Your AI. Your code. Your agent. BYOK AI-powered development workspace.',
    images: ['/logo.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="APPLE" className={`dark ${geistSans.variable} ${geistMono.variable}`}>
      <body className="antialiased bg-canvas text-ink">
        <AuthProvider>
          <ThemeProvider>
            <SmoothScrollProvider>
              {children}
            </SmoothScrollProvider>
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}


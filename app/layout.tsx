import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/lib/auth-context';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || 'https://nba-accreditation-portal.netlify.app'
  ),
  title: 'NBA Accreditation Management System',
  description: 'Multi-Tenant SaaS Platform for NBA Accreditation and OBE Management for UG Engineering Colleges',
  keywords: ['NBA', 'Accreditation', 'Engineering', 'OBE', 'CO-PO Mapping'],
  openGraph: {
    title: 'NBA Accreditation Management System',
    description: 'Centralized platform for NBA Criteria C1–C8 management',
    images: [{ url: '/og-image.png' }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            {children}
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

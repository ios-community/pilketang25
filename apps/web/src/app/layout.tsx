import type { Metadata } from 'next';
import { AuthProvider } from '@/components/provider/AuthProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'PEMIKET 2025 - Pemilihan Ketua Angkatan',
  description: 'Sistem Voting Digital Berbasis QR Code',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-background font-sans antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

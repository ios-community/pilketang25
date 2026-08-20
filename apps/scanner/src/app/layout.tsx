import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PEMIKET 2025 - Kiosk Scanner',
  description: 'Kiosk Pemindai QR Code untuk Bilik Suara',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-background font-sans antialiased">{children}</body>
    </html>
  );
}

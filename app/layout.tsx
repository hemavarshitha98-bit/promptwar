import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { WarehouseProvider } from '@/context/WarehouseContext';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { ToastContainer } from '@/components/common/ToastContainer';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: 'FlowDock — Smart Warehouse Operations & Fulfillment Command Center',
  description:
    'Autonomous warehouse operations command center featuring real-time multi-factor order prioritization, scarce inventory allocation with starvation guard, statistical safety stock reordering, and cascading exception audit trails.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} font-sans bg-slate-950 text-slate-100 min-h-screen antialiased flex flex-col selection:bg-indigo-500 selection:text-white`}
      >
        <WarehouseProvider>
          <Header />
          <div className="flex flex-1 overflow-hidden">
            <Sidebar />
            <main className="flex-1 overflow-y-auto p-6 bg-slate-950">
              {children}
            </main>
          </div>
          <ToastContainer />
        </WarehouseProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { FundoVivo } from "@/components/v3";
import { AppProviders, AppShell } from "@/features/shell";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Fechou - Gestao de Salao",
  description: "Gestao pratica de agenda, comissao e fluxo de caixa para saloes de beleza.",
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body
        className={`${poppins.variable} font-sans antialiased relative min-h-dvh bg-background text-ink`}
        style={{ fontFamily: 'var(--font-poppins), system-ui, sans-serif' }}
      >
        <FundoVivo />
        {/* Conteúdo acima do fundo vivo, como `.scroll > :not(.amb)` do lab v3; sem isso as manchas desbotam o topo. */}
        <div className="relative z-[1]">
          <AppProviders>
            <AppShell>{children}</AppShell>
          </AppProviders>
        </div>
        <Toaster />
      </body>
    </html>
  );
}
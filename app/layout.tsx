import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TradeMind — The Smart Trading Journal",
  description:
    "Automatically import trades from MT4, MT5, Binance, Bybit and OANDA. Get AI insights to improve your trading performance.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full bg-background antialiased`}>
      <body
        className="bg-background text-textPrimary min-h-screen"
        style={{ backgroundColor: "#f8faf8", color: "#1a1a1a" }}
      >
        <div className="min-h-screen bg-background text-textPrimary">{children}</div>
      </body>
    </html>
  );
}

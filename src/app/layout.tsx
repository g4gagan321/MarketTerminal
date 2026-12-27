import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MarketTerminal | Trading Intelligence",
  description: "A read-only trading intelligence workspace for market data, portfolio visibility and research.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

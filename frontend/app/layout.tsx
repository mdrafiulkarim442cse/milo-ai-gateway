import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MILO AI Gateway",
  description: "One API. Multiple Models. One Gateway.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}

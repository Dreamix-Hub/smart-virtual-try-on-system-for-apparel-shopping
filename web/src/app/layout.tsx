import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SENEXA — Virtual try-on",
    template: "%s · SENEXA",
  },
  description:
    "See how kurtas, sherwanis and waistcoats look on you before you buy.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}

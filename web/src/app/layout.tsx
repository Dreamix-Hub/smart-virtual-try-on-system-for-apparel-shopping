import type { Metadata, Viewport } from "next";
import { SessionProvider } from "@/components/auth/session-provider";
import { fonts } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SENEXA — Virtual try-on",
    template: "%s · SENEXA",
  },
  description:
    "See how kurtas, waistcoats and shalwar kameez look on you before you buy.",
};

export const viewport: Viewport = {
  themeColor: "#faf7f2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fonts}>
      <body className="min-h-dvh antialiased">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}

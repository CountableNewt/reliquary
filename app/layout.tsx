import type { Metadata } from "next";
import "../src/styles.css";

export const metadata: Metadata = {
  title: "Reliquary — Your private journal",
  description: "A quiet, private journal powered by ATProto personal Spaces.",
  referrer: "no-referrer",
  icons: { icon: "/favicon.svg" },
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

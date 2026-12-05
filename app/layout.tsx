import type { Metadata } from "next";
import { GeistSerifRegular } from "geist/font/serif/regular";
import "../src/styles.css";
import { ThemeProvider } from "../src/theme";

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
    <html
      lang="en"
      className={GeistSerifRegular.variable}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{const dark=window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=dark?'dark':'light';document.documentElement.classList.toggle('dark',dark)}catch{}`,
          }}
        />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}

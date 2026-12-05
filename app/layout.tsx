import type { Metadata } from "next";
import { GeistSerifRegular } from "geist/font/serif/regular";
import "../src/styles.css";
import { ThemeProvider } from "../src/theme";

const title = "Reliquary — Your Private Journal";
const description =
  "A quiet, private journal powered by ATProto personal Spaces.";
const image = {
  url: "/opengraph-image.png",
  width: 1200,
  height: 630,
  alt: "Reliquary — Keep a Little of Today. Your Private Journal.",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://reliquary.at"),
  openGraph: {
    type: "website",
    url: "https://reliquary.at/",
    siteName: "Reliquary",
    title,
    description,
    images: [image],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [image],
  },
  title,
  description,
  referrer: "no-referrer",
  icons: { icon: { url: "/favicon.svg?v=flourish", type: "image/svg+xml" } },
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

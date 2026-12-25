import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { preferencesScript } from "@/state/preferences-script";
import { Providers } from "./providers";
import "./globals.css";

// Served from this site, so opening the console contacts no font provider.
const plexSans = localFont({
  src: "../../node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
  weight: "100 700",
  variable: "--font-plex-sans",
});
const plexMono = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
      weight: "400",
    },
    {
      path: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
      weight: "500",
    },
  ],
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  title: { default: "Rexal Security Center", template: "%s · Rexal Security Center" },
  description: "Monitor security events and respond to threats across your connected applications.",
  // An administration console has no place in search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: "#0b111b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script below may change the theme before React starts, which is expected.
    <html
      lang="en"
      data-theme="dark"
      data-density="comfortable"
      className={`${plexSans.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferencesScript }} />
      </head>
      <body className="min-h-dvh font-sans text-body antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

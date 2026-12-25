"use client";

import { Button } from "@/components/ui/button";
import "./globals.css";

/**
 * The last safety net, for when the layout itself fails. It replaces the whole
 * document, so it relies on nothing that the layout provides.
 */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en" data-theme="dark">
      <body className="font-sans text-body">
        <title>Something went wrong · Rexal Security Center</title>
        <main className="grid min-h-dvh place-items-center">
          <div role="alert" className="grid justify-items-center gap-3 p-6 text-center">
            <h1 className="text-section">The console could not be loaded</h1>
            <p className="max-w-md text-secondary">
              Your data was not changed. Try again, or reload the page if the problem stays.
            </p>
            <Button onClick={retry}>Try again</Button>
          </div>
        </main>
      </body>
    </html>
  );
}

"use client";

import { RenderError, type RenderErrorProps } from "@/components/ui/render-error";

export default function ErrorPage(props: RenderErrorProps) {
  return (
    <main className="grid min-h-dvh place-items-center">
      <RenderError {...props} />
    </main>
  );
}

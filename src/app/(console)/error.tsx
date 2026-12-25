"use client";

import { RenderError, type RenderErrorProps } from "@/components/ui/render-error";

/** Replaces only the page. Navigation, scope and notifications stay usable. */
export default function ConsoleError(props: RenderErrorProps) {
  return <RenderError {...props} />;
}

/** Class names shared by components that must look and feel the same. */

export const POPOVER = "rounded-lg border border-line bg-raised shadow-pop animate-pop-in";

/** Text fields and select triggers. 16px on touch screens, or iOS zooms the page. */
export const CONTROL =
  "h-9 w-full min-w-0 rounded-md border border-line-strong bg-field px-3 text-data text-ink " +
  "placeholder:text-muted hover:border-secondary aria-invalid:border-crit " +
  "disabled:cursor-not-allowed disabled:opacity-60 pointer-coarse:h-11 pointer-coarse:text-base";

export const MENU_ITEM =
  "flex min-h-8 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-data text-ink outline-none " +
  "select-none data-[highlighted]:bg-hover data-[disabled]:cursor-not-allowed data-[disabled]:text-muted " +
  "pointer-coarse:min-h-11";

"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from "react";
import type { Sort } from "@/hooks/use-table";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { IconButton } from "./button";
import { Select } from "./select";
import { Loading, Skeleton } from "./states";

export interface Column<Row> {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** A second line under the value. In the primary column it is not part of the name of the row. */
  detail?: (row: Row) => ReactNode;
  /** The order of the first click: names from A to Z, times and counts from the top. */
  sortable?: Sort["direction"];
  align?: "end";
  /** Names the row: opens its details, and becomes the heading on phones. */
  primary?: boolean;
  /** Leaves the column out when space is short. The details must still show the value. */
  wideOnly?: boolean;
  className?: string;
}

interface DataTableProps<Row> {
  /** Accessible name, for example "Security events". */
  caption: string;
  columns: Column<Row>[];
  /** Undefined while the first page loads. */
  rows: Row[] | undefined;
  rowKey: (row: Row) => string;
  sort?: Sort;
  onSortChange?: (sort: Sort) => void;
  onOpen?: (row: Row) => void;
  /** For rows with a page of their own. The name becomes a link, and `onOpen` is not used. */
  hrefFor?: (row: Row) => Route;
  /** Key of the row whose details are open. */
  openKey?: string;
  /** Shown instead of the table when there are no rows. */
  empty: ReactNode;
  skeletonRows?: number;
  footer?: ReactNode;
}

const ROW_NAME = "rounded-sm text-left font-medium text-ink hover:text-accent";

/**
 * A table on wide containers and a list of records on narrow ones. Both are the
 * same markup, so the explicit roles keep it a table for screen readers even
 * when the browser no longer lays it out as one.
 */
export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  onOpen,
  hrefFor,
  openKey,
  empty,
  skeletonRows = 8,
  footer,
}: DataTableProps<Row>) {
  const opens = onOpen !== undefined || hrefFor !== undefined;
  const tableRef = useRowFocus(openKey);
  if (rows?.length === 0) return empty;
  const primary = columns.find((column) => column.primary) ?? columns[0];
  const sortable = columns.filter((column) => column.sortable);

  // Clicking anywhere on the row is a shortcut. The button in the primary cell
  // is what keyboards and screen readers use.
  const openFromRow = (event: MouseEvent<HTMLElement>, row: Row) => {
    const onControl = (event.target as HTMLElement).closest("a, button, input, label");
    const selecting = window.getSelection()?.toString();
    if (onControl || selecting) return;
    if (hrefFor) event.currentTarget.querySelector<HTMLElement>("a[data-row]")?.click();
    else onOpen?.(row);
  };

  const table = (
    <table ref={tableRef} role="table" aria-label={caption} className="block w-full text-left text-data @3xl:table">
      <thead role="rowgroup" className="hidden @3xl:table-header-group">
        <tr role="row" className="bg-sunken">
          {columns.map((column) => (
            <HeaderCell key={column.id} column={column} sort={sort} onSortChange={onSortChange} />
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block @3xl:table-row-group">
        {rows
          ? rows.map((row) => {
              const key = rowKey(row);
              const isOpen = key === openKey;
              return (
                <tr
                  key={key}
                  role="row"
                  onClick={opens ? ((event) => openFromRow(event, row)) : undefined}
                  className={cn(
                    "flex flex-col gap-1 border-t border-line px-4 py-3 first:border-t-0 @3xl:table-row @3xl:first:border-t",
                    opens && "cursor-pointer hover:bg-hover",
                    isOpen && "bg-accent-soft hover:bg-accent-soft",
                  )}
                >
                  {columns.map((column) => (
                    <BodyCell key={column.id} column={column} heading={column === primary}>
                      {hrefFor && column === primary ? (
                        <Link href={hrefFor(row)} data-row={key} className={ROW_NAME}>
                          {column.cell(row)}
                        </Link>
                      ) : onOpen && column === primary ? (
                        <button
                          type="button"
                          data-row={key}
                          aria-current={isOpen || undefined}
                          onClick={() => onOpen(row)}
                          className={ROW_NAME}
                        >
                          {column.cell(row)}
                        </button>
                      ) : (
                        column.cell(row)
                      )}
                      {column.detail && (
                        <div className="text-caption text-secondary">{column.detail(row)}</div>
                      )}
                    </BodyCell>
                  ))}
                </tr>
              );
            })
          : Array.from({ length: skeletonRows }, (_, index) => (
              <tr
                key={index}
                role="row"
                className="flex flex-col gap-2 border-t border-line px-4 py-3 first:border-t-0 @3xl:table-row"
              >
                {columns.map((column, position) => (
                  <BodyCell key={column.id} column={column} heading={column === primary}>
                    <Skeleton
                      className={cn("inline-block h-3.5 align-middle", ["w-24", "w-32", "w-16"][(index + position) % 3])}
                    />
                  </BodyCell>
                ))}
              </tr>
            ))}
      </tbody>
    </table>
  );

  return (
    <div className="@container">
      {sort && onSortChange && sortable.length > 0 && (
        <div className="flex items-center gap-2 border-b border-line px-4 py-2 @3xl:hidden">
          <Select
            label="Sort by"
            value={sort.key}
            onValueChange={(key) =>
              onSortChange({ key, direction: sortable.find(({ id }) => id === key)?.sortable ?? sort.direction })
            }
            options={sortable.map(({ id, header }) => ({ value: id, label: `Sort by ${header.toLowerCase()}` }))}
          />
          <IconButton
            icon={sort.direction === "asc" ? ArrowUp : ArrowDown}
            label={sort.direction === "asc" ? "Ascending. Change to descending" : "Descending. Change to ascending"}
            onClick={() => onSortChange({ ...sort, direction: opposite(sort.direction) })}
          />
        </div>
      )}
      <div className="overflow-x-auto">{rows ? table : <Loading label={`Loading ${caption}`}>{table}</Loading>}</div>
      {footer}
    </div>
  );
}

/** Gives focus back to a row when its details close, so a keyboard user continues where they were. */
function useRowFocus(openKey: string | undefined) {
  const tableRef = useRef<HTMLTableElement>(null);
  const previousRef = useRef<string>(undefined);
  useLayoutEffect(() => {
    const closed = openKey === undefined ? previousRef.current : undefined;
    previousRef.current = openKey;
    if (closed === undefined || document.activeElement !== document.body) return;
    tableRef.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(closed)}"]`)?.focus();
  }, [openKey]);
  return tableRef;
}

const opposite = (direction: Sort["direction"]) => (direction === "asc" ? "desc" : "asc");

const cellVisibility = <Row,>({ wideOnly }: Column<Row>) => (wideOnly ? "hidden @6xl:table-cell" : "@3xl:table-cell");

function HeaderCell<Row>({
  column,
  sort,
  onSortChange,
}: Pick<DataTableProps<Row>, "sort" | "onSortChange"> & { column: Column<Row> }) {
  const active = sort?.key === column.id ? sort.direction : undefined;
  const Icon = active === "asc" ? ArrowUp : active === "desc" ? ArrowDown : ArrowUpDown;
  const { sortable: firstDirection } = column;
  return (
    <th
      role="columnheader"
      scope="col"
      aria-sort={active === "asc" ? "ascending" : active === "desc" ? "descending" : undefined}
      className={cn(
        "h-9 px-3 text-label whitespace-nowrap text-muted first:pl-4 last:pr-4",
        cellVisibility(column),
        column.align === "end" && "text-right",
      )}
    >
      {firstDirection && onSortChange ? (
        <button
          type="button"
          onClick={() => onSortChange({ key: column.id, direction: active ? opposite(active) : firstDirection })}
          className={cn("inline-flex items-center gap-1 rounded-sm hover:text-ink", active && "text-ink")}
        >
          {column.header}
          <Icon className={cn("size-3.5", !active && "opacity-50")} aria-hidden />
        </button>
      ) : (
        column.header
      )}
    </th>
  );
}

function BodyCell<Row>({ column, heading, children }: { column: Column<Row>; heading: boolean; children: ReactNode }) {
  return (
    <td
      role="cell"
      className={cn(
        "min-w-0 @3xl:h-(--row-height) @3xl:px-3 @3xl:py-(--cell-y) @3xl:align-middle @3xl:first:pl-4 @3xl:last:pr-4",
        heading ? "order-first pb-1" : "flex items-center justify-between gap-4",
        cellVisibility(column),
        column.align === "end" && "@3xl:text-right",
        column.className,
      )}
    >
      {!heading && <span className="shrink-0 text-caption text-muted @3xl:hidden">{column.header}</span>}
      {children}
    </td>
  );
}

interface PaginationProps {
  /** What the rows are, for example "events". */
  noun: string;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

const PAGE_SIZES = ["10", "25", "50", "100"];

export function Pagination({ noun, page, pageSize, total, onPageChange, onPageSizeChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <nav
      aria-label={`Pages of ${noun}`}
      className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-line px-4 py-2 text-data text-secondary"
    >
      <p role="status" className="mr-auto tabular-nums">
        {formatNumber(first)}–{formatNumber(last)} of {formatNumber(total)} {noun}
      </p>
      {onPageSizeChange && (
        <Select
          label="Rows per page"
          value={String(pageSize)}
          onValueChange={(size) => onPageSizeChange(Number(size))}
          options={PAGE_SIZES.map((size) => ({ value: size, label: `${size} rows` }))}
          className="w-28"
        />
      )}
      <div className="flex items-center gap-2">
        <span className="whitespace-nowrap tabular-nums">
          Page {formatNumber(page)} of {formatNumber(pages)}
        </span>
        <IconButton
          icon={ChevronLeft}
          label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        />
        <IconButton
          icon={ChevronRight}
          label="Next page"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
        />
      </div>
    </nav>
  );
}

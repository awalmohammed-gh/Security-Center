import { useMemo, useState } from "react";

export interface Sort {
  key: string;
  direction: "asc" | "desc";
}

interface TableOptions<Row> {
  /** The value each sortable column is ordered by. */
  sortBy: Record<string, (row: Row) => string | number>;
  initialSort: Sort;
  pageSize?: number;
}

/** Sorting and paging for lists that are loaded in one piece. */
export function useTable<Row>(
  rows: Row[] | undefined,
  { sortBy, initialSort, pageSize: initialPageSize = 10 }: TableOptions<Row>,
) {
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const sorted = useMemo(() => {
    const valueOf = sortBy[sort.key];
    if (!rows || !valueOf) return rows;
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const [x, y] = [valueOf(a), valueOf(b)];
      return x < y ? -sign : x > y ? sign : 0;
    });
  }, [rows, sort, sortBy]);

  const total = rows?.length ?? 0;
  // Filtering can shorten the list while a later page is open.
  const current = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  return {
    rows: sorted?.slice((current - 1) * pageSize, current * pageSize),
    sort,
    onSortChange: (next: Sort) => {
      setSort(next);
      setPage(1);
    },
    pagination: {
      page: current,
      pageSize,
      total,
      onPageChange: setPage,
      onPageSizeChange: (size: number) => {
        setPageSize(size);
        setPage(1);
      },
    },
  };
}

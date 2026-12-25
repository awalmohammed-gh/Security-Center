import { useState } from "react";

/**
 * The page of a list that the service sends page by page. It returns to the
 * first page by itself when `listKey`, which describes the list, changes.
 */
export function usePaging(listKey: string, initialPageSize = 25) {
  const [state, setState] = useState({ listKey, page: 1, pageSize: initialPageSize });
  return {
    page: state.listKey === listKey ? state.page : 1,
    pageSize: state.pageSize,
    onPageChange: (page: number) => setState({ ...state, listKey, page }),
    onPageSizeChange: (pageSize: number) => setState({ listKey, page: 1, pageSize }),
  };
}

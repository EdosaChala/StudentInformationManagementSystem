import { useMemo, useState } from "react";

export function usePagination(items, resetKey = "") {
  const [pageState, setPageState] = useState({ page: 1, resetKey });
  const [pageSize, setPageSizeState] = useState(10);
  const requestedPage = pageState.resetKey === resetKey ? pageState.page : 1;
  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const visibleItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page, pageSize]);

  function setPage(nextPage) {
    setPageState({ page: Math.min(Math.max(1, Number(nextPage) || 1), totalPages), resetKey });
  }

  function setPageSize(nextSize) {
    setPageSizeState(Number(nextSize));
    setPageState({ page: 1, resetKey });
  }

  return {
    visibleItems,
    page,
    pageSize,
    totalCount,
    totalPages,
    setPage,
    setPageSize,
  };
}

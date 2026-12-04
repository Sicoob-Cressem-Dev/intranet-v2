import { useState } from "react";

export function usePagination<T>(items: T[], initialSize = 10) {
  const [requestedPage, setPage] = useState(1);
  const [pageSize, updateSize] = useState(initialSize);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.max(1, Math.min(requestedPage, totalPages));

  return {
    page,
    pageSize,
    totalPages,
    totalItems: items.length,
    visibleItems: items.slice((page - 1) * pageSize, page * pageSize),
    setPage,
    resetPage: () => setPage(1),
    setPageSize: (size: number) => {
      if (Number.isInteger(size) && size > 0) {
        updateSize(size);
        setPage(1);
      }
    },
  };
}

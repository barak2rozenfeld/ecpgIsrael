"use client";

import { useState } from "react";

const PAGE_SIZES = [10, 25, 50];

/** Pages a list that is already loaded. A new resetKey, such as a new filter, goes back to page 1. */
export function usePagination<T>(items: T[], resetKey = "") {
  const [state, setState] = useState({ page: 1, key: resetKey });
  const [pageSize, setSize] = useState(PAGE_SIZES[0]);
  if (state.key !== resetKey) setState({ page: 1, key: resetKey });

  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(state.key === resetKey ? state.page : 1, pageCount);
  const start = (page - 1) * pageSize;

  return {
    pageItems: items.slice(start, start + pageSize),
    page,
    pageCount,
    pageSize,
    total: items.length,
    setPage: (next: number) => setState({ page: next, key: resetKey }),
    setPageSize: (next: number) => {
      setSize(next);
      setState({ page: 1, key: resetKey });
    },
  };
}

function pageNumbers(page: number, pageCount: number) {
  const wanted = [1, page - 1, page, page + 1, pageCount];
  const pages = [...new Set(wanted)].filter((n) => n >= 1 && n <= pageCount);
  return pages.flatMap((n, index) => (index && n - pages[index - 1] > 1 ? [null, n] : [n]));
}

const buttonClass =
  "min-h-9 min-w-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40";

export default function AdminPagination({
  label,
  page,
  pageCount,
  pageSize,
  total,
  setPage,
  setPageSize,
}: Omit<ReturnType<typeof usePagination>, "pageItems"> & { label: string }) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-700">
        <p role="status">
          מציגים {from} עד {to} מתוך {total}
        </p>
        {total > PAGE_SIZES[0] ? (
          <label className="flex items-center gap-2">
            שורות בעמוד
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {pageCount > 1 ? (
        <nav aria-label={label} className="flex flex-wrap items-center gap-1.5">
          <button type="button" className={buttonClass} disabled={page === 1} onClick={() => setPage(page - 1)}>
            הקודם
          </button>
          {pageNumbers(page, pageCount).map((n, index) =>
            n === null ? (
              <span key={`gap-${index}`} className="px-1 text-slate-500" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                aria-current={n === page ? "page" : undefined}
                aria-label={`עמוד ${n}`}
                className={
                  n === page
                    ? "min-h-9 min-w-9 rounded-lg gradient-bg px-3 text-sm font-bold text-white"
                    : buttonClass
                }
              >
                {n}
              </button>
            )
          )}
          <button
            type="button"
            className={buttonClass}
            disabled={page === pageCount}
            onClick={() => setPage(page + 1)}
          >
            הבא
          </button>
        </nav>
      ) : null}
    </div>
  );
}

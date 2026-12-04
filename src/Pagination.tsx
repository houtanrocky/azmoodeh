import { useState } from 'react'

export function usePagination<T>(items: T[], pageSize = 10) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(page, pages)
  const offset = (current - 1) * pageSize
  return { items: items.slice(offset, offset + pageSize), page: current, pages, offset, setPage }
}

export function Pagination({ page, pages, onChange, label }: { page: number; pages: number; onChange: (page: number) => void; label: string }) {
  if (pages <= 1) return null
  return <nav className="list-pagination" aria-label={`${label} pages`}>
    <button type="button" className="secondary-button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
    <span>Page {page} of {pages}</span>
    <button type="button" className="secondary-button" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
  </nav>
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export default function Pagination({
  page,
  pageSize,
  totalCount,
  totalPages,
  setPage,
  setPageSize,
}) {
  if (totalCount <= pageSize) return null;

  const firstItem = (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalCount);
  const buttonStyle = {
    minWidth: 36,
    height: 36,
    border: "1px solid #d5dce7",
    borderRadius: 8,
    background: "#fff",
    color: "#334155",
    font: "inherit",
    cursor: "pointer",
  };

  return (
    <nav
      aria-label="Table pagination"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        flexWrap: "wrap",
        padding: "14px 16px",
        borderTop: "1px solid #e5eaf1",
        color: "#475569",
        fontSize: 13,
      }}
    >
      <span aria-live="polite">Showing {firstItem}–{lastItem} of {totalCount}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span>Rows per page</span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(event) => setPageSize(event.target.value)}
            style={{ ...buttonStyle, padding: "0 8px", height: 34 }}
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
        <button type="button" aria-label="First page" title="First page" disabled={page <= 1} onClick={() => setPage(1)} style={{ ...buttonStyle, opacity: page <= 1 ? 0.45 : 1 }}>«</button>
        <button type="button" aria-label="Previous page" title="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} style={{ ...buttonStyle, opacity: page <= 1 ? 0.45 : 1 }}>‹</button>
        <span style={{ minWidth: 76, textAlign: "center" }}>Page {page} of {totalPages}</span>
        <button type="button" aria-label="Next page" title="Next page" disabled={page >= totalPages} onClick={() => setPage(page + 1)} style={{ ...buttonStyle, opacity: page >= totalPages ? 0.45 : 1 }}>›</button>
        <button type="button" aria-label="Last page" title="Last page" disabled={page >= totalPages} onClick={() => setPage(totalPages)} style={{ ...buttonStyle, opacity: page >= totalPages ? 0.45 : 1 }}>»</button>
      </div>
    </nav>
  );
}

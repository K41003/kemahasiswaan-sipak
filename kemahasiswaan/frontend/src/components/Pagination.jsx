export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="d-flex justify-content-between align-items-center mt-3">
      <small className="text-muted">
        Halaman {page} dari {totalPages}
      </small>
      <div className="btn-group">
        <button className="btn btn-outline-primary btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Sebelumnya
        </button>
        <button className="btn btn-outline-primary btn-sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Berikutnya
        </button>
      </div>
    </nav>
  );
}

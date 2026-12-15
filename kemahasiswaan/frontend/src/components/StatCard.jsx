export default function StatCard({ icon: Icon, label, value, color = '#14305f', bg = '#e7edf8' }) {
  return (
    <div className="card h-100">
      <div className="card-body d-flex align-items-center gap-3">
        <div className="stat-icon" style={{ background: bg, color }}>
          <Icon size={22} />
        </div>
        <div>
          <div className="stat-value">{value}</div>
          <div className="text-muted small">{label}</div>
        </div>
      </div>
    </div>
  );
}

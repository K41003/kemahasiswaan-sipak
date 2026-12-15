import { monthLabel } from '../utils/format.js';

export default function BarChart({ data }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  return (
    <div className="bar-chart" role="img" aria-label="Grafik pengajuan surat per bulan">
      {data.map((d) => (
        <div className="bar-col" key={d.key}>
          <div className="bar-val">{d.total}</div>
          <div className="bar" style={{ height: `${(d.total / max) * 100}%` }} title={`${monthLabel(d.key)}: ${d.total} surat`} />
          <div className="bar-label">{monthLabel(d.key)}</div>
        </div>
      ))}
    </div>
  );
}

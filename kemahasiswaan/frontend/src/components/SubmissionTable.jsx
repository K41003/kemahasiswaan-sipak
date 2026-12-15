import { Link } from 'react-router-dom';
import { Eye } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { fmtDate } from '../utils/format.js';

export default function SubmissionTable({ items, showOrg = false }) {
  if (!items.length) return <div className="text-center text-muted py-5">Belum ada data pengajuan.</div>;
  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead>
          <tr>
            <th>No. Surat</th>
            <th>Perihal</th>
            {showOrg && <th>Organisasi</th>}
            <th>Jenis</th>
            <th>Diajukan</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.id}>
              <td className="text-nowrap">{s.letterNumber}</td>
              <td style={{ minWidth: 220 }}>{s.subject}</td>
              {showOrg && <td>{s.organization?.shortName || s.organization?.name}</td>}
              <td>{s.category?.name}</td>
              <td className="text-nowrap">{fmtDate(s.submittedAt)}</td>
              <td>
                <StatusBadge status={s.status} />
              </td>
              <td className="text-end">
                <Link to={`/pengajuan/${s.id}`} className="btn btn-sm btn-outline-primary">
                  <Eye size={15} className="me-1" />
                  Detail
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

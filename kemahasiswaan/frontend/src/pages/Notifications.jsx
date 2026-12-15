import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCheck } from 'lucide-react';
import api, { errMsg } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import Loading from '../components/Loading.jsx';
import { fmtDateTime } from '../utils/format.js';

export default function Notifications() {
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);

  const load = () => api.get('/notifications', { params: { limit: 100 } }).then((r) => setData(r.data)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); }, []);

  const open = async (n) => {
    if (!n.isRead) await api.put(`/notifications/${n.id}/read`).catch(() => {});
    if (n.link) navigate(n.link);
    else load();
  };
  const readAll = async () => {
    await api.put('/notifications/read-all').catch((e) => toast.error(errMsg(e)));
    load();
  };

  if (!data) return <Loading />;

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h1 className="page-title mb-0">Notifikasi</h1>
          <small className="text-muted">{data.unread} belum dibaca</small>
        </div>
        <button className="btn btn-outline-primary" onClick={readAll} disabled={!data.unread}><CheckCheck size={17} className="me-2" />Tandai semua dibaca</button>
      </div>
      <div className="card">
        {data.items.length === 0 && <div className="p-4 text-center text-muted">Belum ada notifikasi.</div>}
        <div className="list-group list-group-flush">
          {data.items.map((n) => (
            <div key={n.id} className={`list-group-item notif-item ${n.isRead ? '' : 'unread'}`} onClick={() => open(n)}>
              <div className="d-flex justify-content-between gap-2">
                <div className="fw-semibold">{n.title}</div>
                {!n.isRead && <span className="badge text-bg-primary align-self-start">Baru</span>}
              </div>
              <div className="text-muted small">{n.message}</div>
              <div className="text-muted small mt-1">{fmtDateTime(n.createdAt)}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

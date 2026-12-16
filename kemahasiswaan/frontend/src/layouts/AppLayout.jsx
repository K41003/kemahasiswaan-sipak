import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Archive,
  BarChart3,
  Bell,
  Building2,
  FilePlus2,
  Files,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Tags,
  UserCircle,
  UsersRound,
  CalendarCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api from "../api/client.js";
import { fmtDateTime } from "../utils/format.js";

const MENU_WAKA = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pengajuan", label: "Pengajuan Surat", icon: Files },
  { to: "/arsip", label: "Arsip Digital", icon: Archive },
  { to: "/kegiatan-ormawa", label: "Program Kerja", icon: CalendarCheck },
  { to: "/pengurus-ormawa", label: "Kepengurusan", icon: UsersRound },
  // { to: "/organisasi", label: "Organisasi", icon: Building2 },
  { to: "/kategori", label: "Jenis Surat", icon: Tags },
  { to: "/laporan", label: "Laporan", icon: BarChart3 },
  { to: "/notifikasi", label: "Notifikasi", icon: Bell },
  { to: "/profil", label: "Profil", icon: UserCircle },
];

const MENU_KETUA = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pengajuan/baru", label: "Ajukan Surat", icon: FilePlus2, end: true },
  { to: "/pengajuan", label: "Riwayat Pengajuan", icon: Files, end: true },
  { to: "/kegiatan", label: "Program Kerja", icon: CalendarCheck },
  { to: "/anggota", label: "Anggota & Pengurus", icon: UsersRound },
  { to: "/notifikasi", label: "Notifikasi", icon: Bell },
  { to: "/profil", label: "Profil", icon: UserCircle },
];

function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const ref = useRef(null);

  const load = useCallback(() => {
    api
      .get("/notifications", { params: { limit: 6 } })
      .then((r) => setData(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000); // polling tiap 30 detik
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const close = (e) =>
      ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.isRead) await api.put(`/notifications/${n.id}/read`).catch(() => {});
    load();
    if (n.link) navigate(n.link);
  };

  return (
    <div className="position-relative" ref={ref}>
      <button
        className="btn btn-light position-relative"
        onClick={() => {
          setOpen(!open);
          load();
        }}
        aria-label="Notifikasi"
      >
        <Bell size={20} />
        {data.unread > 0 && (
          <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
            {data.unread > 99 ? "99+" : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div className="dropdown-panel">
          <div className="p-3 fw-semibold border-bottom">Notifikasi</div>
          {data.items.length === 0 && (
            <div className="p-3 text-muted small">Belum ada notifikasi.</div>
          )}
          {data.items.map((n) => (
            <div
              key={n.id}
              className={`notif-item p-3 border-bottom ${n.isRead ? "" : "unread"}`}
              onClick={() => openItem(n)}
            >
              <div className="fw-semibold small">{n.title}</div>
              <div className="small text-muted">{n.message}</div>
              <div className="small text-muted mt-1">
                {fmtDateTime(n.createdAt)}
              </div>
            </div>
          ))}
          <button
            className="btn btn-link w-100 py-2"
            onClick={() => {
              setOpen(false);
              navigate("/notifikasi");
            }}
          >
            Lihat semua
          </button>
        </div>
      )}
    </div>
  );
}

export default function AppLayout() {
  const { user, isWaka, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  const menu = isWaka ? MENU_WAKA : MENU_KETUA;
  const doLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand d-flex align-items-center gap-2">
          <GraduationCap size={30} />
          <div style={{ lineHeight: 1.15 }}>
            <div className="fw-bold">SIPAK</div>
            <small className="opacity-75">Layanan Kemahasiswaan</small>
          </div>
        </div>
        <nav className="nav flex-column py-3 flex-grow-1">
          {menu.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-link">
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-top border-secondary-subtle">
          <button className="btn btn-outline-light w-100" onClick={doLogout}>
            <LogOut size={16} className="me-2" />
            Keluar
          </button>
        </div>
      </aside>
      {open && (
        <div className="backdrop-mobile" onClick={() => setOpen(false)} />
      )}

      <div className="main">
        <header className="topbar d-flex align-items-center justify-content-between px-3 py-2">
          <button
            className="btn btn-light d-lg-none"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
          >
            <Menu size={20} />
          </button>
          <div className="d-none d-lg-block text-muted small">
            {isWaka
              ? "Wakil Ketua III Bidang Kemahasiswaan"
              : user.organization?.name}
          </div>
          <div className="d-flex align-items-center gap-3">
            <NotificationBell />
            <div
              className="text-end d-none d-sm-block"
              style={{ lineHeight: 1.2 }}
            >
              <div className="fw-semibold small">{user.name}</div>
              <small className="text-muted">
                {isWaka ? "Waka III" : "Ketua BPH"}
              </small>
            </div>
          </div>
        </header>
        <main className="p-3 p-md-4">
          <Outlet />
        </main>
      </div>
    </>
  );
}

import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import AppLayout from "./layouts/AppLayout.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import SubmissionList from "./pages/SubmissionList.jsx";
import SubmissionForm from "./pages/SubmissionForm.jsx";
import SubmissionDetail from "./pages/SubmissionDetail.jsx";
import Organizations from "./pages/Organizations.jsx";
import Kepengurusan from "./pages/Kepengurusan.jsx";
import Activities from "./pages/Activities.jsx";
import ActivityDetail from "./pages/ActivityDetail.jsx";
import Categories from "./pages/Categories.jsx";
import Reports from "./pages/Reports.jsx";
import Notifications from "./pages/Notifications.jsx";
import Profile from "./pages/Profile.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="pengajuan" element={<SubmissionList key="semua" />} />
        <Route
          path="pengajuan/baru"
          element={
            <ProtectedRoute roles={["KETUA_BPH"]}>
              <SubmissionForm />
            </ProtectedRoute>
          }
        />
        <Route path="pengajuan/:id" element={<SubmissionDetail />} />
        <Route
          path="arsip"
          element={
            <ProtectedRoute roles={["WAKA3"]}>
              <SubmissionList key="arsip" archive />
            </ProtectedRoute>
          }
        />
        <Route
          path="anggota"
          element={
            <ProtectedRoute roles={["KETUA_BPH"]}>
              <Kepengurusan />
            </ProtectedRoute>
          }
        />
        <Route
          path="organisasi"
          element={
            <ProtectedRoute roles={["WAKA3"]}>
              <Organizations />
            </ProtectedRoute>
          }
        />
        <Route
          path="pengurus-ormawa"
          element={
            <ProtectedRoute roles={["WAKA3"]}>
              <Kepengurusan />
            </ProtectedRoute>
          }
        />
        <Route
          path="organisasi/:orgId/anggota"
          element={
            <ProtectedRoute roles={["WAKA3"]}>
              <Kepengurusan />
            </ProtectedRoute>
          }
        />

        <Route
          path="kegiatan"
          element={
            <ProtectedRoute roles={["KETUA_BPH"]}>
              <Activities />
            </ProtectedRoute>
          }
        />
        <Route
          path="kegiatan-ormawa"
          element={
            <ProtectedRoute roles={["WAKA3"]}>
              <Activities />
            </ProtectedRoute>
          }
        />
        <Route path="kegiatan/:id" element={<ActivityDetail />} />
        <Route
          path="organisasi/:orgId/kegiatan"
          element={
            <ProtectedRoute roles={["WAKA3"]}>
              <Activities />
            </ProtectedRoute>
          }
        />
        <Route
          path="kategori"
          element={
            <ProtectedRoute roles={["WAKA3"]}>
              <Categories />
            </ProtectedRoute>
          }
        />
        <Route
          path="laporan"
          element={
            <ProtectedRoute roles={["WAKA3"]}>
              <Reports />
            </ProtectedRoute>
          }
        />
        <Route path="notifikasi" element={<Notifications />} />
        <Route path="profil" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

import { createBrowserRouter, Navigate } from 'react-router-dom';
import { LoginPage } from '../features/auth/LoginPage';
import { ForbiddenPage } from '../features/auth/ForbiddenPage';
import { NotFoundPage } from '../features/auth/NotFoundPage';
import { RoleGuard } from '../components/RoleGuard';
import { AppShell } from '../components/AppShell';

// Dashboards
import { DashboardRouter } from '../features/dashboard/DashboardRouter';

// Dosen
import { WizardPengajuan } from '../features/pengalihan/WizardPengajuan';
import { DaftarPengajuanDosen } from '../features/pengalihan/DaftarPengajuanDosen';

// Admin
import { AntreanVerifikasi } from '../features/admin/AntreanVerifikasi';
import { MasterDataPage } from '../features/admin/MasterDataPage';
import { HeatmapPage } from '../features/admin/HeatmapPage';
import { AuditLogPage } from '../features/admin/AuditLogPage';

// Calendar & Notifications
import { JadwalKalenderPage } from '../features/jadwal/JadwalKalenderPage';
import { NotifikasiPage } from '../features/notifikasi/NotifikasiPage';
import { ProfileSettingsPage } from '../features/profile/ProfileSettingsPage';

export const router = createBrowserRouter([
  // Public route
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/403',
    element: <ForbiddenPage />,
  },

  // Protected App Shell Routes
  {
    path: '/',
    element: (
      <RoleGuard allowedRoles={['mahasiswa', 'dosen', 'admin_prodi']}>
        <AppShell />
      </RoleGuard>
    ),
    children: [
      {
        index: true,
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: 'dashboard',
        element: <DashboardRouter />,
      },
      {
        path: 'jadwal',
        element: (
          <RoleGuard allowedRoles={['mahasiswa', 'dosen']}>
            <JadwalKalenderPage />
          </RoleGuard>
        ),
      },
      // Dosen Specific Routes
      {
        path: 'dosen/ajukan',
        element: (
          <RoleGuard allowedRoles={['dosen']}>
            <WizardPengajuan />
          </RoleGuard>
        ),
      },
      {
        path: 'dosen/pengajuan',
        element: (
          <RoleGuard allowedRoles={['dosen']}>
            <DaftarPengajuanDosen />
          </RoleGuard>
        ),
      },
      // Admin Specific Routes
      {
        path: 'admin/verifikasi',
        element: (
          <RoleGuard allowedRoles={['admin_prodi']}>
            <AntreanVerifikasi />
          </RoleGuard>
        ),
      },
      {
        path: 'admin/master',
        element: (
          <RoleGuard allowedRoles={['admin_prodi']}>
            <MasterDataPage />
          </RoleGuard>
        ),
      },
      {
        path: 'admin/heatmap',
        element: (
          <RoleGuard allowedRoles={['admin_prodi']}>
            <HeatmapPage />
          </RoleGuard>
        ),
      },
      {
        path: 'admin/audit',
        element: (
          <RoleGuard allowedRoles={['admin_prodi']}>
            <AuditLogPage />
          </RoleGuard>
        ),
      },
      // Notifications
      {
        path: 'notifikasi',
        element: <NotifikasiPage />,
      },
      // Profile Settings
      {
        path: 'profil',
        element: <ProfileSettingsPage />,
      },
    ],
  },

  // Catch-all 404
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);


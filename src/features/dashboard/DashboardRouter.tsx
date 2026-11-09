import React from 'react';
import { useAuth } from '../auth/AuthProvider';
import { DosenDashboard } from './DosenDashboard';
import { AdminDashboard } from './AdminDashboard';
import { MahasiswaDashboard } from './MahasiswaDashboard';
import { Skeleton } from '../../components/ui/LoadingSkeleton';

export const DashboardRouter: React.FC = () => {
  const { role, loading } = useAuth();

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton lines={2} />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton type="card" />
          <Skeleton type="card" />
          <Skeleton type="card" />
        </div>
      </div>
    );
  }

  if (role === 'dosen') {
    return <DosenDashboard />;
  }

  if (role === 'admin_prodi') {
    return <AdminDashboard />;
  }

  return <MahasiswaDashboard />;
};


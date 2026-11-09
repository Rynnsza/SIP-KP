import React from 'react';
import type { StatusPengalihan } from '../../types/database';

interface StatusBadgeProps {
  status: StatusPengalihan;
  className?: string;
}

const statusConfig: Record<StatusPengalihan, { label: string; className: string; dotColor: string }> = {
  menunggu: {
    label: 'Menunggu Verifikasi',
    className: 'bg-amber-50 text-amber-800 border border-amber-200/80',
    dotColor: 'bg-amber-500',
  },
  disetujui: {
    label: 'Disetujui',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200/80',
    dotColor: 'bg-emerald-500',
  },
  ditolak: {
    label: 'Ditolak',
    className: 'bg-red-50 text-red-800 border border-red-200/80',
    dotColor: 'bg-red-500',
  },
  dibatalkan: {
    label: 'Dibatalkan',
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
    dotColor: 'bg-slate-400',
  },
  kedaluwarsa: {
    label: 'Kedaluwarsa',
    className: 'bg-slate-100 text-slate-500 border border-slate-200',
    dotColor: 'bg-slate-400',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const config = statusConfig[status] || {
    label: status,
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
    dotColor: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide ${config.className} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dotColor}`} />
      {config.label}
    </span>
  );
};


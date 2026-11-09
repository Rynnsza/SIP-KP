import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { useAuth } from './AuthProvider';

export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();
  const { role, keluar } = useAuth();

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-slate-200 shadow-xl space-y-5">
        <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto border border-red-100">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold text-red-600 tracking-wider uppercase font-mono">
            Galat 403 • Akses Ditolak
          </span>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900">
            Hak Akses Tidak Mencukupi
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            Akun Anda terdaftar dengan peran{' '}
            <strong className="text-slate-800 uppercase font-mono">{role || 'Tamu'}</strong>. Halaman ini
            memerlukan hak akses khusus atau otorisasi dari Program Studi.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
          <button
            onClick={() => navigate('/dashboard')}
            className="px-4 py-2.5 bg-blue-700 text-white text-xs font-semibold rounded-xl hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
          >
            <Home className="w-4 h-4" />
            <span>Kembali ke Dasbor</span>
          </button>
          <button
            onClick={async () => {
              await keluar();
              navigate('/login');
            }}
            className="px-4 py-2.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ganti Akun</span>
          </button>
        </div>
      </div>
    </div>
  );
};


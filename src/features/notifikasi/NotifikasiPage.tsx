import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/AuthProvider';
import type { Notifikasi } from '../../types/database';
import { useToast } from '../../components/ui/Toast';
import {
  Bell,
  CheckCheck,
  Info,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Inbox,
} from 'lucide-react';

export const NotifikasiPage: React.FC = () => {
  const { profile } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notifikasi[]>([]);

  const fetchNotifications = async () => {
    if (!profile?.id) return;
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('notifikasi')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setNotifications(data as Notifikasi[]);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [profile?.id]);

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.dibaca).map((n) => n.id);
    if (unreadIds.length === 0) return;

    try {
      const { error } = await supabase.rpc('tandai_notifikasi_dibaca', {
        p_ids: unreadIds,
      });

      if (!error) {
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, dibaca: true }))
        );
        toast({
          title: 'Semua Notifikasi Ditandai Dibaca',
          variant: 'success',
        });
      }
    } catch {
      toast({
        title: 'Gagal memperbarui notifikasi',
        variant: 'error',
      });
    }
  };

  const getIcon = (jenis: string) => {
    switch (jenis) {
      case 'sukses':
        return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
      case 'peringatan':
        return <AlertTriangle className="w-5 h-5 text-amber-600" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      default:
        return <Info className="w-5 h-5 text-blue-600" />;
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900 flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-blue-700" />
            <span>Pusat Notifikasi</span>
          </h1>
          <p className="text-xs text-slate-500">
            Riwayat pemberitahuan pengajuan, persetujuan, dan perubahan jadwal perkuliahan.
          </p>
        </div>

        {notifications.some((n) => !n.dibaca) && (
          <button
            onClick={handleMarkAllRead}
            className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4 text-blue-600" />
            <span>Tandai Semua Dibaca</span>
          </button>
        )}
      </div>

      {/* Notifications List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500 animate-pulse">
            Memuat pemberitahuan...
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-12 text-center text-slate-500 space-y-2">
            <Inbox className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs">Tidak ada notifikasi saat ini.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex items-start gap-4 transition-colors ${
                !n.dibaca ? 'bg-blue-50/40' : 'bg-white'
              }`}
            >
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-sm shrink-0">
                {getIcon(n.jenis)}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className={`text-xs sm:text-sm font-bold ${
                      !n.dibaca ? 'text-blue-950 font-display' : 'text-slate-800'
                    }`}
                  >
                    {n.judul}
                  </h3>
                  <span className="text-[10px] text-slate-400 font-mono shrink-0">
                    {new Date(n.created_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{n.pesan}</p>
              </div>

              {!n.dibaca && (
                <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-2" />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};


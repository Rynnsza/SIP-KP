import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { useNotifications } from '../contexts/NotificationContext';
import type { Notifikasi } from '../types/database';
import {
  Bell,
  CheckCheck,
  Info,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Inbox,
  ArrowRight,
} from 'lucide-react';

interface NotificationDropdownProps {
  theme?: 'light' | 'dark';
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  theme = 'light',
}) => {
  const { role } = useAuth();
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const toggleDropdown = () => {
    if (!isOpen) {
      fetchNotifications();
    }
    setIsOpen(!isOpen);
  };

  // Mark all unread notifications as read
  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await markAllAsRead();
  };

  // Click on a notification item
  const handleItemClick = async (notif: Notifikasi) => {
    // 1. Mark as read if not already read
    if (!notif.dibaca) {
      await markAsRead(notif.id);
    }

    // 2. Close dropdown
    setIsOpen(false);

    // 3. Navigate directly to the relevant page
    const titleLower = notif.judul.toLowerCase();
    const isPengajuan =
      titleLower.includes('pengajuan') ||
      titleLower.includes('pengalihan') ||
      titleLower.includes('verifikasi');

    if (role === 'admin_prodi' || isPengajuan) {
      if (role === 'admin_prodi') {
        const query = notif.ref_id ? `?id=${notif.ref_id}` : '';
        navigate(`/admin/verifikasi${query}`);
        return;
      }
    }

    if (role === 'dosen') {
      navigate('/dosen/pengajuan');
    } else if (role === 'mahasiswa') {
      navigate('/jadwal');
    } else {
      navigate('/dashboard');
    }
  };

  const getIcon = (jenis: string) => {
    switch (jenis) {
      case 'sukses':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case 'peringatan':
        return <AlertTriangle className="w-4 h-4 text-amber-600" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Info className="w-4 h-4 text-blue-600" />;
    }
  };

  const formatWaktuNotif = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      {/* ─── BELL BUTTON WITH ALERT WAVE ─────────────────────────────────── */}
      <button
        onClick={toggleDropdown}
        className={`relative p-2 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-center ${
          theme === 'dark'
            ? 'bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 active:scale-95'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 active:scale-95'
        } ${isOpen ? (theme === 'dark' ? 'bg-white/15 text-white ring-2 ring-blue-400/40' : 'bg-slate-100 text-blue-700 ring-2 ring-blue-500/20') : ''}`}
        title="Pusat Notifikasi"
        aria-label="Pusat Notifikasi"
      >
        <Bell className="w-5 h-5 transition-transform duration-200" />

        {/* Gelombang Alert (Ping Ripple Effect) when unreadCount > 0 */}
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 pointer-events-none">
            {/* Outer wave ping */}
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
            {/* Inner badge */}
            <span className="relative inline-flex items-center justify-center rounded-full h-4 min-w-[16px] px-1 bg-red-600 text-[10px] font-extrabold text-white shadow-sm ring-2 ring-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          </span>
        )}
      </button>

      {/* ─── FLOATING ALERT DROPDOWN POPOVER ─────────────────────────────── */}
      {isOpen && (
        <div
          className="absolute right-0 mt-2.5 w-[330px] sm:w-[380px] max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-2xl border border-slate-200/90 ring-1 ring-black/5 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150 origin-top-right text-slate-800"
          style={{
            boxShadow:
              '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
          }}
        >
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-blue-50/40 border-b border-slate-200/70 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="relative w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-xs sm:text-sm text-slate-900">
                  Pusat Notifikasi
                </h3>
                {unreadCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200/80">
                    {unreadCount} baru
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
                    Semua dibaca
                  </span>
                )}
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-100/60 px-2 py-1 rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                title="Tandai semua notifikasi sudah dibaca"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Tandai Dibaca</span>
              </button>
            )}
          </div>

          {/* Alert List */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 scrollbar-thin">
            {loading && notifications.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin mx-auto" />
                <p className="text-xs text-slate-500 font-medium">Memuat notifikasi...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                  <Inbox className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-500 font-medium">
                  Belum ada notifikasi saat ini
                </p>
                <p className="text-[11px] text-slate-400">
                  Pemberitahuan perubahan jadwal atau verifikasi akan muncul di sini.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const isPengajuan =
                  n.judul.toLowerCase().includes('pengajuan') ||
                  n.judul.toLowerCase().includes('pengalihan');

                return (
                  <button
                    key={n.id}
                    onClick={() => handleItemClick(n)}
                    className={`w-full text-left p-3 sm:p-3.5 flex items-start gap-3 transition-all duration-150 group cursor-pointer ${
                      !n.dibaca
                        ? 'bg-blue-50/50 hover:bg-blue-100/50 border-l-[3px] border-l-blue-600'
                        : 'bg-white hover:bg-slate-50/90 border-l-[3px] border-l-transparent'
                    }`}
                  >
                    {/* Icon container */}
                    <div
                      className={`p-2 rounded-xl shrink-0 transition-transform group-hover:scale-105 shadow-xs ${
                        !n.dibaca
                          ? 'bg-white border border-blue-200 text-blue-600'
                          : 'bg-slate-100 border border-slate-200 text-slate-500'
                      }`}
                    >
                      {getIcon(n.jenis)}
                    </div>

                    {/* Content text */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold truncate ${
                            !n.dibaca ? 'text-blue-950 font-display' : 'text-slate-800'
                          }`}
                        >
                          {n.judul}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {formatWaktuNotif(n.created_at)}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                        {n.pesan}
                      </p>

                      {/* Click Target Hint */}
                      <div className="flex items-center justify-between pt-0.5">
                        {isPengajuan && role === 'admin_prodi' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 group-hover:text-blue-700 group-hover:underline">
                            Buka Antrean Verifikasi
                            <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                            Klik untuk membuka
                          </span>
                        )}

                        {!n.dibaca && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer note */}
          <div className="px-3.5 py-2 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
            <span>SIP-KP Realtime Alert</span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Tersambung
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

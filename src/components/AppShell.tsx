import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { supabase } from '../lib/supabase';
import unujaLogo from '../assets/UNUJA.png';
import {
  LayoutDashboard,
  Calendar,
  FilePlus,
  ListOrdered,
  CheckSquare,
  Database,
  Flame,
  FileText,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronRight,
  UserCog,
} from 'lucide-react';

export const AppShell: React.FC = () => {
  const { profile, role, keluar } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Fetch unread notifications count
  useEffect(() => {
    if (!profile?.id) return;

    const fetchUnread = async () => {
      const { count } = await supabase
        .from('notifikasi')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', profile.id)
        .eq('dibaca', false);

      setUnreadCount(count || 0);
    };

    fetchUnread();

    // Setup realtime subscription for notifications
    const channel = supabase
      .channel('notifikasi-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifikasi',
          filter: `user_id=eq.${profile.id}`,
        },
        () => {
          fetchUnread();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id]);

  const handleLogout = async () => {
    await keluar();
    navigate('/login');
  };

  // Menu items configured by role
  const navItems = [
    {
      label: 'Dasbor Utama',
      path: '/dashboard',
      icon: LayoutDashboard,
      roles: ['mahasiswa', 'dosen', 'admin_prodi'],
    },
    {
      label: 'Jadwal Kuliah',
      path: '/jadwal',
      icon: Calendar,
      roles: ['mahasiswa', 'dosen'],
    },
    // Dosen items
    {
      label: 'Ajukan Pengalihan',
      path: '/dosen/ajukan',
      icon: FilePlus,
      roles: ['dosen'],
    },
    {
      label: 'Pengajuan Saya',
      path: '/dosen/pengajuan',
      icon: ListOrdered,
      roles: ['dosen'],
    },
    // Admin items
    {
      label: 'Antrean Verifikasi',
      path: '/admin/verifikasi',
      icon: CheckSquare,
      roles: ['admin_prodi'],
    },
    {
      label: 'Data Master',
      path: '/admin/master',
      icon: Database,
      roles: ['admin_prodi'],
    },
    {
      label: 'Heatmap Titik Sumbat',
      path: '/admin/heatmap',
      icon: Flame,
      roles: ['admin_prodi'],
    },
    {
      label: 'Audit Log',
      path: '/admin/audit',
      icon: FileText,
      roles: ['admin_prodi'],
    },
    // Universal Notifications
    {
      label: 'Notifikasi',
      path: '/notifikasi',
      icon: Bell,
      roles: ['mahasiswa', 'dosen', 'admin_prodi'],
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    // Pengaturan Profil
    {
      label: 'Pengaturan Profil',
      path: '/profil',
      icon: UserCog,
      roles: ['mahasiswa', 'dosen', 'admin_prodi'],
    },
  ];

  const filteredNavItems = navItems.filter(
    (item) => role && item.roles.includes(role)
  );

  return (
    <div className="min-h-screen bg-surface flex flex-col lg:flex-row antialiased">
      {/* ─── SIDEBAR (Desktop) ──────────────────────────────────────────────── */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#0a192f] text-white shrink-0 border-r border-slate-800 select-none">
        {/* Brand Header */}
        <div className="p-4 border-b border-white/10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 p-1 flex items-center justify-center border border-white/15 shadow-md shrink-0">
            <img
              src={unujaLogo}
              alt="Logo UNUJA"
              className="w-full h-full object-contain filter drop-shadow"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs uppercase tracking-widest text-blue-300 font-bold truncate">
              SIP-KP UNUJA
            </span>
            <span className="text-[11px] text-slate-400 truncate">
              Teknik Informatika
            </span>
          </div>
        </div>

        {/* User Identity Chip */}
        <button
          onClick={() => navigate('/profil')}
          className="p-3 mx-3 my-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-3 text-left transition-all cursor-pointer group"
          title="Buka Pengaturan Profil"
        >
          <div className="w-9 h-9 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold text-xs uppercase border border-blue-400/30 shrink-0 group-hover:border-blue-400/60">
            {profile?.nama?.charAt(0) || 'U'}
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-xs font-semibold text-white truncate group-hover:text-blue-200">
              {profile?.nama || 'Pengguna'}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-400 font-mono">
                {profile?.nomor_induk}
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-500/30 text-blue-200 uppercase font-semibold">
                {role}
              </span>
            </div>
          </div>
        </button>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-900/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.badge ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-900">
                    {item.badge}
                  </span>
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Sistem</span>
          </button>
        </div>
      </aside>

      {/* ─── MOBILE DRAWER & NAVBAR ────────────────────────────────────────── */}
      <div className="lg:hidden bg-[#0a192f] text-white p-3.5 border-b border-slate-800 flex items-center justify-between sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white/10 p-1 flex items-center justify-center border border-white/15 shadow-sm shrink-0">
            <img src={unujaLogo} alt="Logo UNUJA" className="w-full h-full object-contain" />
          </div>
          <span className="font-display font-bold text-sm tracking-tight">SIP-KP UNUJA</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Profile Quick Link Mobile */}
          <button
            onClick={() => navigate('/profil')}
            className="p-2 rounded-lg bg-white/5 text-slate-300 hover:text-white"
            title="Profil"
          >
            <UserCog className="w-5 h-5" />
          </button>

          {/* Notification Quick Link */}
          <button
            onClick={() => navigate('/notifikasi')}
            className="relative p-2 rounded-lg bg-white/5 text-slate-300 hover:text-white"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-amber-500 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg bg-white/5 text-slate-300 hover:text-white"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 bg-[#0a192f] text-white flex flex-col h-full shadow-2xl z-10">
            {/* Header Brand Sidebar Mobile */}
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/10 p-1 flex items-center justify-center border border-white/15 shadow-md shrink-0">
                  <img
                    src={unujaLogo}
                    alt="Logo UNUJA"
                    className="w-full h-full object-contain filter drop-shadow"
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-display font-bold text-sm tracking-tight text-white">
                    SIP-KP UNUJA
                  </span>
                  <span className="text-[10px] text-blue-300 font-medium truncate">
                    Teknik Informatika
                  </span>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Tutup Menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* User Identity Chip Mobile */}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('/profil');
              }}
              className="p-3 mx-3 my-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-3 text-left transition-all cursor-pointer group"
              title="Buka Pengaturan Profil"
            >
              <div className="w-9 h-9 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold text-xs uppercase border border-blue-400/30 shrink-0 group-hover:border-blue-400/60">
                {profile?.nama?.charAt(0) || 'U'}
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-xs font-semibold text-white truncate group-hover:text-blue-200">
                  {profile?.nama || 'Pengguna'}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-mono">
                    {profile?.nomor_induk}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-500/30 text-blue-200 uppercase font-semibold">
                    {role}
                  </span>
                </div>
              </div>
            </button>

            <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto">
              {filteredNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-medium ${
                        isActive ? 'bg-blue-600 text-white font-semibold' : 'text-slate-300'
                      }`
                    }
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-900">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <div className="p-4 border-t border-white/10">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-red-400 bg-red-500/10 rounded-xl"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar Sistem</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MAIN CONTENT AREA ──────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Header Bar */}
        <header className="hidden lg:flex items-center justify-between h-16 px-8 bg-white border-b border-slate-200">
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <img src={unujaLogo} alt="Logo UNUJA" className="w-8 h-8 object-contain drop-shadow-xs" />
            <span className="font-semibold text-slate-800">Teknik Informatika UNUJA</span>
            <span>•</span>
            <span className="text-slate-400">Semester Ganjil 2026/2027</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Notification Bell */}
            <button
              onClick={() => navigate('/notifikasi')}
              className="relative p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Notifikasi"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-extrabold bg-red-600 text-white rounded-full px-1 shadow-sm">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* User Pill Button to Profile */}
            <button
              onClick={() => navigate('/profil')}
              className="flex items-center gap-2.5 pl-3 border-l border-slate-200 hover:opacity-85 transition-opacity cursor-pointer group text-left"
              title="Buka Pengaturan Profil"
            >
              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-xs uppercase border border-blue-200 group-hover:bg-blue-200 transition-colors">
                {profile?.nama?.charAt(0) || 'U'}
              </div>
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold text-slate-900 truncate max-w-[150px] group-hover:text-blue-600">
                  {profile?.nama || 'Pengguna'}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {profile?.nomor_induk}
                </span>
              </div>
            </button>
          </div>
        </header>

        {/* Dynamic Page Outlet */}
        <div className="p-4 sm:p-6 lg:p-8 flex-1">
          <Outlet />
        </div>
      </main>
    </div>
  );
};


import React, { useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useToast } from '../../components/ui/Toast';
import { supabase } from '../../lib/supabase';
import unujaLogo from '../../assets/UNUJA.png';
import {
  User,
  Mail,
  KeyRound,
  ShieldCheck,
  Building2,
  GraduationCap,
  Save,
  Lock,
  Eye,
  EyeOff,
  Calendar,
  BadgeCheck,
  Loader2,
  CheckCircle2,
  School,
  Sparkles,
} from "lucide-react";

export const ProfileSettingsPage: React.FC = () => {
  const { profile, role, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<"info" | "security" | "academic">(
    "info",
  );

  // Form Data Diri
  const [nama, setNama] = useState(profile?.nama || "");
  const [email, setEmail] = useState(profile?.email || "");
  const [savingInfo, setSavingInfo] = useState(false);

  // Form Keamanan / Ganti Password
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Sync state saat profile berhasil dimuat atau diperbarui (tanpa cascading render effect)
  const [prevProfileId, setPrevProfileId] = useState(profile?.id);
  if (profile && profile.id !== prevProfileId) {
    setPrevProfileId(profile.id);
    setNama(profile.nama || '');
    setEmail(profile.email || '');
  }

  // Handler Update Profil (Nama & Email)
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.id) return;

    if (!nama.trim()) {
      showToast("error", "Nama lengkap tidak boleh kosong");
      return;
    }

    try {
      setSavingInfo(true);
      const { error } = await supabase
        .from("profiles")
        .update({
          nama: nama.trim(),
          email: email.trim(),
        })
        .eq("id", profile.id);

      if (error) {
        showToast("error", `Gagal menyimpan profil: ${error.message}`);
        return;
      }

      await refreshProfile();
      showToast("success", "Data profil berhasil diperbarui");
    } catch {
      showToast("error", "Terjadi kesalahan sistem saat menyimpan profil");
    } finally {
      setSavingInfo(false);
    }
  };

  // Handler Ganti Kata Sandi
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      showToast("error", "Kata sandi baru minimal harus 8 karakter");
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast("error", "Konfirmasi kata sandi tidak cocok");
      return;
    }

    try {
      setSavingPassword(true);
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        showToast("error", `Gagal mengubah kata sandi: ${error.message}`);
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      showToast("success", "Kata sandi akun Anda berhasil diperbarui");
    } catch {
      showToast("error", "Terjadi kesalahan saat memperbarui kata sandi");
    } finally {
      setSavingPassword(false);
    }
  };

  const getRoleBadge = () => {
    switch (role) {
      case "admin_prodi":
        return {
          label: "Admin Program Studi",
          bg: "bg-purple-500/20 text-purple-200 border-purple-400/30",
          dot: "bg-purple-400",
        };
      case "dosen":
        return {
          label: "Dosen Pengampu",
          bg: "bg-blue-500/20 text-blue-200 border-blue-400/30",
          dot: "bg-blue-400",
        };
      case "mahasiswa":
      default:
        return {
          label: "Mahasiswa",
          bg: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
          dot: "bg-emerald-400",
        };
    }
  };

  const roleBadge = getRoleBadge();

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* ─── HERO BRANDING CARD ───────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0a192f] via-[#0f274a] to-[#1e3a8a] text-white p-6 sm:p-8 shadow-lg border border-slate-700/50">
        {/* Ambient Glows */}
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-10 bottom-0 w-60 h-60 bg-indigo-500/15 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Logo UNUJA Avatar */}
          <div className="relative shrink-0">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white/10 backdrop-blur-md p-2 border border-white/20 shadow-xl flex items-center justify-center">
              <img
                src={unujaLogo}
                alt="Logo Universitas Nurul Jadid (UNUJA)"
                className="w-full h-full object-contain filter drop-shadow-md"
              />
            </div>
            <div
              className="absolute -bottom-1.5 -right-1.5 p-1 rounded-full bg-emerald-500 text-white shadow-md border-2 border-[#0a192f]"
              title="Akun Aktif"
            >
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>

          {/* User & Institution Info */}
          <div className="flex-1 text-center sm:text-left space-y-2">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border backdrop-blur-sm ${roleBadge.bg}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${roleBadge.dot} animate-pulse`}
                />
                {roleBadge.label}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-white/10 border border-white/15 text-blue-200">
                <BadgeCheck className="w-3.5 h-3.5 text-blue-300" />
                Terverifikasi SSO UNUJA
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-display tracking-tight">
              {profile?.nama || "Pengguna SIP-KP"}
            </h1>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-y-1 gap-x-4 text-xs text-blue-100/90 font-medium">
              <span className="flex items-center gap-1.5 font-mono">
                <Lock className="w-3.5 h-3.5 text-blue-300" />
                {profile?.nomor_induk || "-"}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-300" />
                Fakultas Teknik (FT)
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-blue-300" />
                Teknik Informatika
              </span>
            </div>

            <p className="text-xs text-blue-200/70 pt-1">
              Universitas Nurul Jadid (UNUJA) • Paiton, Probolinggo
            </p>
          </div>
        </div>
      </div>

      {/* ─── TAB NAVIGATION ──────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab("info")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer ${
            activeTab === "info"
              ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          <User className="w-4 h-4" />
          <span>Informasi Pribadi</span>
        </button>

        <button
          onClick={() => setActiveTab("security")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer ${
            activeTab === "security"
              ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Keamanan & Sandi</span>
        </button>

        <button
          onClick={() => setActiveTab("academic")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer ${
            activeTab === "academic"
              ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          <School className="w-4 h-4" />
          <span>Info Institusi & Peran</span>
        </button>
      </div>

      {/* ─── TAB 1: INFORMASI PRIBADI ────────────────────────────────────── */}
      {activeTab === "info" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 font-display">
              Informasi Data Diri
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Perbarui nama tampilan dan email resmi yang terhubung dengan akun
              akademik Anda.
            </p>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Nomor Induk (Read Only) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Nomor Induk (
                  {role === "mahasiswa"
                    ? "NIM"
                    : role === "dosen"
                      ? "NIDN"
                      : "ID Staf"}
                  )
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    disabled
                    value={profile?.nomor_induk || ""}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-600 text-sm font-mono cursor-not-allowed select-none"
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Nomor Induk bersifat permanen. Hubungi Biro Akademik FT untuk
                  koreksi data.
                </p>
              </div>

              {/* Peran Sistem (Read Only) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Peran Akses Sistem
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                  </div>
                  <input
                    type="text"
                    disabled
                    value={roleBadge.label}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-700 text-sm font-medium cursor-not-allowed select-none"
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Ditetapkan berdasarkan SK Pengangkatan Akademik FT UNUJA.
                </p>
              </div>

              {/* Nama Lengkap (Editable) */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama lengkap beserta gelar (jika ada)"
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                  />
                </div>
              </div>

              {/* Email Resmi (Editable) */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Alamat Email Resmi <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="contoh: nama@mhs.unuja.ac.id atau nama@unuja.ac.id"
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all font-mono"
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Digunakan untuk menerima notifikasi pengalihan kuliah dan
                  pengumuman prodi.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                disabled={savingInfo}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-xs sm:text-sm hover:bg-blue-700 shadow-md shadow-blue-600/20 transition-all disabled:opacity-60 cursor-pointer"
              >
                {savingInfo ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Simpan Perubahan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── TAB 2: KEAMANAN & KATA SANDI ────────────────────────────────── */}
      {activeTab === "security" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 font-display">
              Perbarui Kata Sandi Akun
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Gunakan kata sandi yang kuat dengan kombinasi huruf, angka, dan
              karakter khusus.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-5 max-w-xl">
            {/* Kata Sandi Baru */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Kata Sandi Baru <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type={showNewPassword ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Konfirmasi Kata Sandi */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Konfirmasi Kata Sandi Baru{" "}
                <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Hint Ketentuan Password */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                Ketentuan Keamanan Sandi:
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-slate-500 pl-1">
                <li
                  className={
                    newPassword.length >= 8
                      ? "text-emerald-600 font-medium"
                      : ""
                  }
                >
                  Panjang minimal 8 karakter
                </li>
                <li
                  className={
                    newPassword &&
                    confirmPassword &&
                    newPassword === confirmPassword
                      ? "text-emerald-600 font-medium"
                      : ""
                  }
                >
                  Kata sandi baru dan konfirmasi harus cocok
                </li>
              </ul>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingPassword || !newPassword || !confirmPassword}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-xs sm:text-sm hover:bg-blue-700 shadow-md shadow-blue-600/20 transition-all disabled:opacity-60 cursor-pointer"
              >
                {savingPassword ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memperbarui Sandi...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>Perbarui Kata Sandi</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── TAB 3: INFO AKADEMIK & INSTITUSI ─────────────────────────────── */}
      {activeTab === "academic" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Kartu Institusi */}
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-150 flex items-center justify-center text-blue-600">
                  <School className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Perguruan Tinggi
                  </h3>
                  <p className="text-xs text-slate-500">
                    Universitas Nurul Jadid (UNUJA)
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pondok Pesantren Nurul Jadid, Karanganyar, Kec. Paiton,
                Kabupaten Probolinggo, Jawa Timur 67291.
              </p>
            </div>

            {/* Kartu Fakultas & Prodi */}
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-150 flex items-center justify-center text-indigo-600">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Fakultas & Program Studi
                  </h3>
                  <p className="text-xs text-slate-500">Fakultas Teknik (FT)</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Program Studi S1 Teknik Informatika — Terakreditasi Baik Sekali
                oleh LAM INFOKOM.
              </p>
            </div>

            {/* Kartu Periode Akademik */}
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-150 flex items-center justify-center text-emerald-600">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Semester Aktif
                  </h3>
                  <p className="text-xs text-slate-500">
                    Kalender Akademik Resmi
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                Semester Ganjil 2026/2027 (Periode Perkuliahan Reguler &
                Pengganti).
              </p>
            </div>

            {/* Kartu Hak Akses Peran */}
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-150 flex items-center justify-center text-amber-600">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Hak Akses Sistem
                  </h3>
                  <p className="text-xs text-slate-500">
                    Sesuai Peran: {roleBadge.label}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {role === "admin_prodi" &&
                  "Akses penuh verifikasi pengalihan jadwal, manajemen data master, monitoring heatmap titik sumbat, dan audit log prodi."}
                {role === "dosen" &&
                  "Pengajuan pengalihan jadwal kuliah, rekomendasi slot bebas bentrok, kunci sementara 24 jam, dan monitoring kelas ampu."}
                {role === "mahasiswa" &&
                  "Melihat kalender jadwal kuliah reguler dan pengalihan pengganti, notifikasi perubahan jadwal, dan presensi."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

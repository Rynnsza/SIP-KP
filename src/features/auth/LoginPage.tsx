import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import unujaLogo from "../../assets/UNUJA.png";
import {
  BadgeCheck,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Building2,
  AlertCircle,
  CheckCircle2,
  CalendarCheck,
  Loader2,
} from "lucide-react";

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { masuk } = useAuth();

  const [nomorInduk, setNomorInduk] = useState("2321400173");
  const [password, setPassword] = useState("secret1234");
  const [showPassword, setShowPassword] = useState(false);
  const [ingatSaya, setIngatSaya] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!nomorInduk.trim() || !password) {
      setErrorMessage("Nomor Induk dan kata sandi wajib diisi");
      return;
    }

    try {
      setLoading(true);
      const res = await masuk(nomorInduk, password);
      if (res.error) {
        setErrorMessage(res.error);
        return;
      }

      // Berhasil login -> arahkan ke dashboard atau previous location
      const from =
        (location.state as { from?: { pathname: string } })?.from?.pathname ||
        "/dashboard";
      navigate(from, { replace: true });
    } catch {
      setErrorMessage("Terjadi kesalahan sistem. Silakan coba kembali.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:grid lg:grid-cols-2 bg-surface text-slate-800 antialiased">
      {/* LEFT COLUMN: Academic Branding & Conflict Matrix Glassmorphic Engine */}
      <div className="relative bg-gradient-to-br from-[#0a192f] via-[#0f274a] to-[#1e3a8a] text-white p-6 sm:p-10 lg:p-14 flex flex-col justify-between overflow-hidden">
        {/* Ambient Lighting Blobs */}
        <div className="ambient-blob -right-24 -top-24 w-96 h-96 bg-blue-500/20" />
        <div className="ambient-blob -left-20 bottom-12 w-80 h-80 bg-indigo-500/20" />

        {/* Subtle Precision Engineering Grid Pattern */}
        <div className="absolute inset-0 grid-overlay pointer-events-none" />

        {/* Main Left Column Content */}
        <div className="relative z-10 space-y-6 lg:space-y-8 max-w-xl mx-auto lg:mx-0 w-full">
          {/* University & Faculty Branding Crest */}
          <div className="flex items-center gap-3.5">
            <div className="p-1.5 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-md flex items-center justify-center shrink-0">
              <img
                src={unujaLogo}
                alt="Logo Universitas Nurul Jadid (UNUJA)"
                className="h-12 w-12 object-contain filter drop-shadow"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-xs uppercase tracking-widest text-blue-200 font-bold">
                Universitas Nurul Jadid (UNUJA)
              </span>
              <span className="text-sm sm:text-base font-semibold text-white tracking-tight font-display">
                Fakultas Teknik{" "}
                <span className="text-blue-300 font-normal">•</span> Teknik
                Informatika
              </span>
            </div>
          </div>

          {/* Headline & Value Proposition */}
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-semibold tracking-wide backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              SISTEM INFORMASI AKADEMIK RESMI
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white font-display tracking-tight leading-snug">
              Sistem Informasi Penjadwalan & Pengalihan Kuliah Pengganti
            </h1>
            <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed font-normal">
              Solusi otomatisasi deteksi irisan waktu bebas bentrok untuk Dosen,
              Mahasiswa, dan Program Studi Teknik Informatika secara presisi dan
              terpusat.
            </p>
          </div>

          {/* Conflict-Free Dynamic Scheduling Card Showcase */}
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-4 sm:p-5 lg:p-6 border border-white/15 shadow-2xl space-y-4">
            {/* Card Header Indicator */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-blue-300" />
                <span className="text-xs sm:text-sm text-white font-semibold font-display">
                  Simulasi Irisan Waktu Bebas Bentrok
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-400/20 border border-blue-300/40 text-blue-200 text-[11px] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                Algoritma Bebas Bentrok Aktif
              </div>
            </div>

            {/* Time Matrix Slot 1 */}
            <div className="bg-slate-900/40 p-3.5 rounded-xl border border-white/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm text-white font-semibold">
                  Pemrograman Web Lanjut (Kelas IF-3A)
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-blue-600/40 text-blue-200 font-mono text-xs border border-blue-400/40 font-bold">
                  07:00 - 09:30 WIB
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-blue-200">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  <span>Bebas Bentrok Ruang Lab 2 & Dosen</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30 text-[11px] font-medium">
                  Buffer Time 15 Min
                </span>
              </div>
            </div>

            {/* Time Matrix Slot 2 */}
            <div className="bg-slate-900/40 p-3.5 rounded-xl border border-white/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm text-white font-semibold">
                  Kecerdasan Buatan (Kelas IF-5B)
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-blue-600/40 text-blue-200 font-mono text-xs border border-blue-400/40 font-bold">
                  10:00 - 12:30 WIB
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-blue-200">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  <span>Tervalidasi 38/38 Mahasiswa Hadir</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30 text-[11px] font-medium">
                  Buffer Time 15 Min
                </span>
              </div>
            </div>

            {/* Micro Analytics Strip */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-center">
              <div className="bg-white/5 py-2 px-1 rounded-lg">
                <div className="font-mono text-sm sm:text-base font-bold text-blue-300">
                  99.4%
                </div>
                <div className="text-[10px] text-blue-200/80 uppercase tracking-wider font-semibold">
                  Presisi Bebas Bentrok
                </div>
              </div>
              <div className="bg-white/5 py-2 px-1 rounded-lg">
                <div className="font-mono text-sm sm:text-base font-bold text-white">
                  0
                </div>
                <div className="text-[10px] text-blue-200/80 uppercase tracking-wider font-semibold">
                  Irisan Bentrok
                </div>
              </div>
              <div className="bg-white/5 py-2 px-1 rounded-lg">
                <div className="font-mono text-sm sm:text-base font-bold text-blue-300">
                  100%
                </div>
                <div className="text-[10px] text-blue-200/80 uppercase tracking-wider font-semibold">
                  Validasi Ruang & Dosen
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Left Bottom Legal Metadata */}
        <div className="relative z-10 pt-6 mt-8 border-t border-white/10 text-blue-200/70 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 max-w-xl mx-auto lg:mx-0 w-full">
          <span>© 2026 Universitas Nurul Jadid (UNUJA)</span>
          <span>Paiton, Probolinggo, Jawa Timur</span>
        </div>
      </div>

      {/* RIGHT COLUMN: Enterprise Authentication Console */}
      <div className="bg-white flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Header Branding with UNUJA Logo */}
          <div className="flex items-center gap-3 pb-2 lg:hidden">
            <img
              src={unujaLogo}
              alt="Logo UNUJA"
              className="h-11 w-11 object-contain drop-shadow-sm"
            />
            <div>
              <div className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Universitas Nurul Jadid
              </div>
              <div className="text-xs text-slate-500">
                Fakultas Teknik • Teknik Informatika
              </div>
            </div>
          </div>

          {/* Access Hierarchy Pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shadow-sm text-xs font-medium">
            <BadgeCheck className="w-4 h-4 text-blue-600" />
            <span>Mendukung Akun: Mahasiswa | Dosen | Admin Prodi</span>
          </div>

          {/* Heading Typography with Desktop UNUJA Logo */}
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-slate-900 tracking-tight">
                Selamat Datang Kembali
              </h2>
              <p className="text-sm text-slate-500">
                Silakan masukkan kredensial akun Anda untuk mengakses sistem
              </p>
            </div>
            <img
              src={unujaLogo}
              alt="Logo UNUJA"
              className="hidden sm:block h-14 w-14 object-contain shrink-0 drop-shadow-sm p-0.5"
            />
          </div>

          {/* Error Alert Banner */}
          {errorMessage && (
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200/80 text-red-700 text-xs transition-all shadow-sm">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-semibold block mb-0.5">
                  Autentikasi Gagal
                </span>
                {errorMessage}
              </div>
            </div>
          )}

          {/* Main Login Form */}
          <form className="space-y-4" onSubmit={handleSubmit}>
            {/* Nomor Induk Field */}
            <div className="space-y-1.5">
              <label
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider"
                htmlFor="identity-input"
              >
                Nomor Induk (NIM / NIDN / NIP){" "}
                <span className="text-red-500">*</span>
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <BadgeCheck className="w-5 h-5 text-slate-400" />
                </div>
                <input
                  id="identity-input"
                  name="identity"
                  type="text"
                  required
                  value={nomorInduk}
                  onChange={(e) => setNomorInduk(e.target.value)}
                  placeholder=""
                  className="block w-full pl-11 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label
                className="block text-xs font-semibold text-slate-700 uppercase tracking-wider"
                htmlFor="password-input"
              >
                Kata Sandi <span className="text-red-500">*</span>
              </label>
              <div className="relative rounded-xl shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-5 h-5 text-slate-400" />
                </div>
                <input
                  id="password-input"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder=""
                  className="block w-full pl-11 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                  title={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5 text-slate-500" />
                  ) : (
                    <Eye className="w-5 h-5 text-slate-500" />
                  )}
                </button>
              </div>
            </div>

            {/* Auxiliary Options Row */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={ingatSaya}
                  onChange={(e) => setIngatSaya(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500/30 accent-blue-600 cursor-pointer"
                />
                <span className="text-xs text-slate-600 font-medium">
                  Ingat saya
                </span>
              </label>
              <a
                href="#forgot"
                onClick={(e) => {
                  e.preventDefault();
                  alert(
                    "Silakan hubungi Biro Akademik FT untuk reset kata sandi akun Anda.",
                  );
                }}
                className="text-xs text-blue-700 hover:text-blue-900 font-semibold transition-colors hover:underline"
              >
                Lupa kata sandi?
              </a>
            </div>

            {/* Primary Sign-In Action */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-gradient-to-r from-blue-800 to-blue-600 hover:from-blue-900 hover:to-blue-700 active:scale-[0.99] text-white font-semibold text-sm py-3 px-4 rounded-xl shadow-lg shadow-blue-900/20 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Sistem</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Alternative SSO Pathway */}
          <div className="space-y-4 pt-1">
            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-[11px] text-slate-400 font-medium tracking-wider uppercase">
                atau masuk dengan
              </span>
            </div>
            <button
              type="button"
              disabled
              className="w-full bg-white border border-slate-300 text-slate-400 text-xs font-semibold py-2.5 px-4 rounded-xl shadow-sm flex items-center justify-center gap-2.5 transition-all cursor-not-allowed opacity-60"
              title="Fitur Single Sign-On sedang dalam tahap integrasi dengan server UNUJA"
            >
              <Building2 className="w-4 h-4 text-slate-400" />
              <span>Single Sign-On (SSO UNUJA) — Segera Hadir</span>
            </button>
          </div>

          {/* Academic Support Assistance */}
          <div className="pt-4 border-t border-slate-200 text-center">
            <p className="text-xs text-slate-500 leading-relaxed">
              Kendala akses akun?{" "}
              <a
                href="#helpdesk"
                onClick={(e) => {
                  e.preventDefault();
                  alert(
                    "Biro Akademik FT: ft@unuja.ac.id | WhatsApp ICT: 0812-3456-7890",
                  );
                }}
                className="text-blue-700 font-semibold hover:underline"
              >
                Hubungi Helpdesk ICT UNUJA
              </a>{" "}
              atau Biro Akademik FT.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

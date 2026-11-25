import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import unujaLogo from "../../assets/UNUJA.png";
import bgUnuja from "../../assets/bg-unuja.jpg";
import {
  KeyRound,
  Eye,
  EyeOff,
  Building2,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  User,
  GraduationCap,
  Loader2,
  LogIn,
} from "lucide-react";

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { masuk } = useAuth();

  // Matikan isi otomatis (default kosong)
  const [nomorInduk, setNomorInduk] = useState("");
  const [password, setPassword] = useState("");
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
      const res = await masuk(nomorInduk.trim(), password);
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
    <div className="relative min-h-screen w-full flex items-center justify-center p-3.5 sm:p-6 lg:p-8 overflow-y-auto antialiased select-none">
      {/* ─── FULLSCREEN BACKGROUND WITH BLUR & AMBIENT VIGNETTE ─────────── */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat scale-105 filter blur-[3px]"
        style={{ backgroundImage: `url(${bgUnuja})` }}
      />
      {/* Dark frosted glass overlay */}
      <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]" />
      <div className="fixed inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-slate-950/30" />

      {/* ─── FLOATING CARD (TRANSPARENT GLASSMORPHISM) ───────────────────── */}
      <div className="relative z-10 w-full max-w-sm sm:max-w-md md:max-w-4xl rounded-3xl overflow-hidden shadow-2xl shadow-black/50 border border-white/20 grid grid-cols-1 md:grid-cols-12 backdrop-blur-xl bg-white/95 my-auto transition-all">
        {/* TOP / LEFT: Deep Sapphire Glass Brand Section */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#0c1f3d]/95 via-[#0f284f]/90 to-[#091528]/95 text-white p-6 sm:p-7 md:p-9 lg:p-10 flex flex-col justify-between border-b md:border-b-0 md:border-r border-white/10 relative overflow-hidden">
          {/* Subtle light glow behind brand */}
          <div className="absolute -top-16 -left-16 w-48 h-48 bg-blue-500/20 rounded-full blur-2xl pointer-events-none" />

          {/* Top Tag Pill (Desktop) */}
          <div className="relative z-10 hidden md:block">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-200 tracking-wider uppercase backdrop-blur-md">
              <Building2 className="w-3.5 h-3.5 text-blue-300" />
              <span>PORTAL AKADEMIK</span>
            </div>
          </div>

          {/* Main Brand Middle Content */}
          <div className="relative z-10 my-2 md:my-8 space-y-3 md:space-y-4">
            {/* UNUJA Emblem Logo */}
            <div className="w-13 h-13 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-2xl bg-white/10 p-2 flex items-center justify-center border border-white/20 shadow-lg backdrop-blur-md">
              <img
                src={unujaLogo}
                alt="Logo Universitas Nurul Jadid"
                className="w-full h-full object-contain filter drop-shadow"
              />
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight font-display text-white">
                SIP-KP
              </h1>
              <p className="text-[10px] sm:text-[11px] md:text-xs font-bold tracking-widest text-blue-300 uppercase mt-0.5 md:mt-1">
                SISTEM MONITORING & PENJADWALAN KULIAH PENGGANTI
              </p>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
              Platform integrasi evaluasi perkuliahan dan pemantauan kinerja perkuliahan Universitas Nurul Jadid.
            </p>
          </div>

          {/* Bottom Trust & Feature Badges (Desktop) */}
          <div className="relative z-10 pt-4 border-t border-white/10 space-y-2.5 text-xs text-blue-100 hidden md:block">
            <div className="flex items-center gap-2.5">
              <div className="w-5 h-5 rounded-md bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <span className="font-medium text-[11px] sm:text-xs">
                Terintegrasi SIMPT Kampus & SIAKAD
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-5 h-5 rounded-md bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              </div>
              <span className="font-medium text-[11px] sm:text-xs">
                Akses Keamanan Data Terenkripsi
              </span>
            </div>
          </div>
        </div>

        {/* BOTTOM / RIGHT: Crisp Glass Form Section */}
        <div className="md:col-span-7 bg-white/95 md:bg-white/95 backdrop-blur-xl p-6 sm:p-8 md:p-9 lg:p-10 flex flex-col justify-between">
          <div className="space-y-5 sm:space-y-6">
            {/* Mobile Header: Blue squircle with Graduation Cap icon */}
            <div className="md:hidden text-center pt-1">
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30 flex items-center justify-center mx-auto mb-2.5">
                <GraduationCap className="w-7 h-7 text-white" />
              </div>
              <h2 className="text-xl font-bold font-display text-slate-900 tracking-tight">
                Portal Akademik
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Universitas Nurul Jadid
              </p>
            </div>

            {/* Desktop Header */}
            <div className="hidden md:block">
              <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-slate-900 tracking-tight">
                Masuk ke Akun
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Silakan lengkapi kredensial identitas Anda di bawah ini.
              </p>
            </div>

            {/* Error Message Alert */}
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-xs text-red-800 animate-shake">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-bold text-red-900">Autentikasi Gagal</p>
                  <p className="mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
              {/* Field: Username / NIM / NIDN */}
              <div className="space-y-1.5">
                <label
                  htmlFor="nomor-induk-input"
                  className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider"
                >
                  USERNAME <span className="text-slate-400 font-normal lowercase">(nidn / nim / nip)</span>
                </label>
                <div className="relative rounded-xl border border-slate-300 bg-slate-50/60 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20 transition-all">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    id="nomor-induk-input"
                    name="username_field"
                    type="text"
                    required
                    autoComplete="off"
                    value={nomorInduk}
                    onChange={(e) => setNomorInduk(e.target.value)}
                    placeholder="Masukkan NIDN / NIM atau Username"
                    className="block w-full pl-10 pr-4 py-3 bg-transparent text-slate-900 text-xs sm:text-sm placeholder:text-slate-400 focus:outline-none font-medium"
                  />
                </div>
              </div>

              {/* Field: Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="password-input"
                  className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider"
                >
                  PASSWORD
                </label>
                <div className="relative rounded-xl border border-slate-300 bg-slate-50/60 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20 transition-all">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    id="password-input"
                    name="password_field"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full pl-10 pr-11 py-3 bg-transparent text-slate-900 text-xs sm:text-sm placeholder:text-slate-400 focus:outline-none font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                    title={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4 text-slate-500" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Remember Me & Help Link */}
              <div className="flex items-center justify-between pt-0.5">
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
                      "Silakan hubungi Biro Akademik FT UNUJA untuk bantuan pemulihan kata sandi akun Anda."
                    );
                  }}
                  className="text-xs text-blue-700 hover:text-blue-900 font-semibold transition-colors hover:underline"
                >
                  Lupa kata sandi?
                </a>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-blue-600/25 hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99] mt-3"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi Akun...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>Masuk Sistem Sekarang</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer Metadata */}
          <div className="pt-5 mt-5 border-t border-slate-200 text-center space-y-0.5">
            <p className="text-[11px] font-bold text-slate-700 tracking-wider uppercase">
              © 2026 UNIVERSITAS NURUL JADID
            </p>
            <p className="text-[10px] text-slate-400">
              SIP-KP • Sistem Monitoring Pembelajaran
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

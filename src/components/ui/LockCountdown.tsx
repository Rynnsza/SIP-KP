import React, { useState, useEffect } from 'react';
import { Lock, Clock, AlertTriangle } from 'lucide-react';
import { formatSisaWaktu, kunciMasihAktif } from '../../lib/waktu';

interface LockCountdownProps {
  lockedUntil: string | null;
  className?: string;
  showIcon?: boolean;
}

export const LockCountdown: React.FC<LockCountdownProps> = ({
  lockedUntil,
  className = '',
  showIcon = true,
}) => {
  const [sisaText, setSisaText] = useState<string>('');
  const [isCritical, setIsCritical] = useState<boolean>(false);
  const [isActive, setIsActive] = useState<boolean>(false);

  useEffect(() => {
    if (!lockedUntil) {
      setSisaText('Tanpa Kunci');
      setIsActive(false);
      setIsCritical(false);
      return;
    }

    const checkLock = () => {
      const active = kunciMasihAktif(lockedUntil);
      setIsActive(active);

      if (!active) {
        setSisaText('Kedaluwarsa');
        setIsCritical(false);
        return;
      }

      setSisaText(formatSisaWaktu(lockedUntil));

      // Jika sisa waktu kurang dari 3 jam (10800000 ms)
      const diffMs = new Date(lockedUntil).getTime() - Date.now();
      setIsCritical(diffMs < 3 * 60 * 60 * 1000);
    };

    checkLock();
    const interval = setInterval(checkLock, 10000); // periksa tiap 10 detik

    return () => clearInterval(interval);
  }, [lockedUntil]);

  if (!lockedUntil) return null;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-medium ${
        !isActive
          ? 'bg-slate-100 text-slate-500 border border-slate-200'
          : isCritical
          ? 'bg-red-50 text-red-700 border border-red-200 animate-pulse'
          : 'bg-blue-50 text-blue-700 border border-blue-200'
      } ${className}`}
      title={`Temporary Lock hingga: ${lockedUntil}`}
    >
      {showIcon && (
        isCritical ? (
          <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
        ) : isActive ? (
          <Lock className="w-3.5 h-3.5 text-blue-600" />
        ) : (
          <Clock className="w-3.5 h-3.5 text-slate-400" />
        )
      )}
      <span>{sisaText}</span>
    </span>
  );
};


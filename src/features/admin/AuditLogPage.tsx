import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import type { AuditLog } from '../../types/database';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { FileText } from 'lucide-react';

export const AuditLogPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    const fetchAudit = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('audit_log')
          .select('*, aktor:profiles(*)')
          .order('created_at', { ascending: false })
          .limit(100);

        if (!error && data) {
          setLogs(data as AuditLog[]);
        }
      } catch (err) {
        console.error('Error fetching audit logs:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAudit();
  }, []);

  const columns: Column<AuditLog>[] = [
    {
      key: 'created_at',
      header: 'Waktu Aksi',
      sortable: true,
      render: (item) => (
        <span className="font-mono text-slate-600 text-xs">
          {new Date(item.created_at).toLocaleString('id-ID')}
        </span>
      ),
    },
    {
      key: 'aktor',
      header: 'Aktor Pelaksana',
      render: (item) => (
        <div>
          <span className="font-bold text-slate-900 block text-xs">
            {item.aktor?.nama || 'Sistem'}
          </span>
          <span className="text-[11px] text-slate-500 font-mono">
            {item.aktor?.nomor_induk || 'SYSTEM'}
          </span>
        </div>
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      sortable: true,
      render: (item) => {
        let badgeColor = 'bg-slate-100 text-slate-800';
        if (item.aksi.includes('setujui')) badgeColor = 'bg-emerald-100 text-emerald-800';
        if (item.aksi.includes('tolak') || item.aksi.includes('batal'))
          badgeColor = 'bg-red-100 text-red-800';
        if (item.aksi.includes('override')) badgeColor = 'bg-purple-100 text-purple-800';

        return (
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${badgeColor}`}
          >
            {item.aksi}
          </span>
        );
      },
    },
    {
      key: 'entitas',
      header: 'Entitas Target',
      render: (item) => (
        <span className="font-mono text-xs text-slate-700">{item.entitas}</span>
      ),
    },
    {
      key: 'detail',
      header: 'Rincian / Alasan',
      render: (item) => {
        const detailStr = item.detail ? JSON.stringify(item.detail) : '-';
        return (
          <span
            className="text-xs text-slate-600 truncate max-w-xs block"
            title={detailStr}
          >
            {detailStr}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display text-slate-900 flex items-center gap-2.5">
          <FileText className="w-6 h-6 text-blue-700" />
          <span>Jejak Audit Sistem (Audit Log)</span>
        </h1>
        <p className="text-xs text-slate-500">
          Semua aksi kritis (persetujuan, penolakan, pembatalan, dan override Prodi) tercatat secara permanen dan tidak dapat diubah (append-only).
        </p>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <DataTable
          data={logs as unknown as Record<string, unknown>[]}
          columns={columns as unknown as Column<Record<string, unknown>>[]}
          loading={loading}
          searchPlaceholder="Cari jejak audit berdasarkan aksi atau aktor..."
          emptyMessage="Belum ada riwayat audit log."
        />
      </div>
    </div>
  );
};

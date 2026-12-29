import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle2, AlertTriangle, X, Loader2 } from 'lucide-react';

interface ColumnDef {
  key: string;
  label: string;
  required?: boolean;
}

interface CsvImportDialogProps {
  open: boolean;
  onClose: () => void;
  onImport: (data: Record<string, string>[]) => Promise<void>;
  columns: ColumnDef[];
  title: string;
  templateFileName?: string;
  sampleRows?: string[][];
}

export const CsvImportDialog: React.FC<CsvImportDialogProps> = ({
  open,
  onClose,
  onImport,
  columns,
  title,
  templateFileName = 'template.csv',
  sampleRows,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const normalizeKey = (str: string) => str.toLowerCase().replace(/[\s_\-.]/g, '');

  // Robust CSV/Excel parser with auto-delimiter & header normalization
  const parseCSV = (text: string) => {
    // Strip UTF-8 BOM if present
    const cleanText = text.replace(/^\uFEFF/, '');
    const lines = cleanText.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (lines.length < 2) {
      setErrors(['File CSV minimal harus memiliki baris header dan 1 baris data.']);
      return;
    }

    // Auto-detect delimiter: comma (,), semicolon (;), or tab (\t)
    const firstLine = lines[0];
    const commaCount = (firstLine.match(/,/g) || []).length;
    const semicolonCount = (firstLine.match(/;/g) || []).length;
    const tabCount = (firstLine.match(/\t/g) || []).length;

    let delimiter = ',';
    if (semicolonCount > commaCount && semicolonCount >= tabCount) {
      delimiter = ';';
    } else if (tabCount > commaCount && tabCount > semicolonCount) {
      delimiter = '\t';
    }

    const rawHeaders = firstLine
      .split(delimiter)
      .map((h) => h.trim().replace(/^["']|["']$/g, ''));

    // Match raw headers to ColumnDef (exact key, label, or normalized)
    const headerMapping: { [idx: number]: ColumnDef } = {};
    const matchedCols = new Set<string>();

    rawHeaders.forEach((rawH, idx) => {
      const normRaw = normalizeKey(rawH);
      const matched = columns.find(
        (c) =>
          c.key === rawH ||
          c.label === rawH ||
          normalizeKey(c.key) === normRaw ||
          normalizeKey(c.label) === normRaw
      );
      if (matched) {
        headerMapping[idx] = matched;
        matchedCols.add(matched.key);
      }
    });

    const missingHeaders = columns
      .filter((c) => c.required)
      .filter((c) => !matchedCols.has(c.key));

    if (missingHeaders.length > 0) {
      setErrors([
        `Kolom wajib berikut tidak ditemukan dalam CSV: ${missingHeaders
          .map((c) => `${c.label} (${c.key})`)
          .join(', ')}`,
      ]);
      return;
    }

    const rows: Record<string, string>[] = [];
    const validationErrors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i]
        .split(delimiter)
        .map((v) => v.trim().replace(/^["']|["']$/g, ''));
      const rowObj: Record<string, string> = {};

      // Fill in mapped columns
      Object.entries(headerMapping).forEach(([idxStr, colDef]) => {
        const idx = parseInt(idxStr, 10);
        const val = values[idx] || '';
        rowObj[colDef.key] = val;
        // Also provide label key in case handler accesses by label
        rowObj[colDef.label] = val;
      });

      // Validasi baris wajib
      for (const col of columns) {
        if (col.required && !rowObj[col.key]) {
          validationErrors.push(`Baris ${i + 1}: Kolom '${col.label}' tidak boleh kosong`);
        }
      }

      rows.push(rowObj);
    }

    setErrors(validationErrors.slice(0, 10)); // max 10 error preview
    setParsedRows(rows);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setFile(selected);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      parseCSV(content);
    };
    reader.readAsText(selected);
  };

  const handleDownloadTemplate = () => {
    // Generate clean CSV with UTF-8 BOM so Microsoft Excel opens it directly with correct columns
    const headerRow = columns.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(',');
    const rowsContent =
      sampleRows && sampleRows.length > 0
        ? sampleRows.map((r) => r.map((val) => `"${val.replace(/"/g, '""')}"`).join(',')).join('\r\n')
        : columns.map((c) => `"contoh_${c.key}"`).join(',');

    const csvContent = `\uFEFF${headerRow}\r\n${rowsContent}\r\n`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', templateFileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExecuteImport = async () => {
    if (parsedRows.length === 0 || errors.length > 0) return;
    try {
      setLoading(true);
      await onImport(parsedRows);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <Upload className="w-5 h-5 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-800 font-display">{title}</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {/* Action Download Template */}
          <div className="flex items-center justify-between p-3.5 bg-blue-50/60 border border-blue-200/60 rounded-xl">
            <div>
              <span className="font-semibold text-blue-900 block">Belum punya format CSV?</span>
              <span className="text-blue-700">Gunakan template resmi untuk menghindari kesalahan kolom.</span>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 bg-white text-blue-700 border border-blue-300 font-semibold rounded-lg hover:bg-blue-50 transition-colors shrink-0"
            >
              Unduh Template
            </button>
          </div>

          {/* Upload Area */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-blue-500 hover:bg-blue-50/20 transition-all cursor-pointer"
          >
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="font-semibold text-slate-700">
              {file ? file.name : 'Klik untuk memilih file CSV'}
            </p>
            <p className="text-slate-400 text-[11px] mt-0.5">Format file yang didukung: .csv (UTF-8)</p>
          </div>

          {/* Errors list */}
          {errors.length > 0 && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-red-900">
                <AlertTriangle className="w-4 h-4 text-red-600" />
                <span>Ditemukan kesalahan pada file CSV ({errors.length}):</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Preview Table */}
          {parsedRows.length > 0 && errors.length === 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{parsedRows.length} baris data siap diimpor. Menampilkan 5 baris pertama:</span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200 max-h-48">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      {columns.map((c) => (
                        <th key={c.key} className="p-2 font-semibold border-b">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsedRows.slice(0, 5).map((row, idx) => (
                      <tr key={idx} className="border-b last:border-none">
                        {columns.map((c) => (
                          <td key={c.key} className="p-2 text-slate-600">
                            {row[c.key] || '-'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading || parsedRows.length === 0 || errors.length > 0}
            onClick={handleExecuteImport}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Impor Data ({parsedRows.length})</span>
          </button>
        </div>
      </div>
    </div>
  );
};


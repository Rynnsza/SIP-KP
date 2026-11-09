import React from 'react';

interface SkeletonProps {
  className?: string;
  lines?: number;
  type?: 'text' | 'card' | 'table-row';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  lines = 1,
  type = 'text',
}) => {
  if (type === 'table-row') {
    return (
      <tr className="animate-pulse border-b border-slate-100">
        <td colSpan={10} className="p-4">
          <div className="flex gap-4">
            <div className="h-4 bg-slate-200 rounded w-1/4" />
            <div className="h-4 bg-slate-200 rounded w-1/3" />
            <div className="h-4 bg-slate-200 rounded w-1/6" />
            <div className="h-4 bg-slate-200 rounded w-1/4" />
          </div>
        </td>
      </tr>
    );
  }

  if (type === 'card') {
    return (
      <div className={`p-5 rounded-xl border border-slate-200 bg-white shadow-sm animate-pulse space-y-3 ${className}`}>
        <div className="h-4 bg-slate-200 rounded w-1/3" />
        <div className="h-8 bg-slate-200 rounded w-1/2" />
        <div className="h-3 bg-slate-200 rounded w-3/4" />
      </div>
    );
  }

  return (
    <div className={`space-y-2 animate-pulse ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className={`h-4 bg-slate-200 rounded ${
            i === lines - 1 && lines > 1 ? 'w-2/3' : 'w-full'
          }`}
        />
      ))}
    </div>
  );
};


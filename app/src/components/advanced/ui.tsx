import React from 'react';
import { csvCell } from '../../lib/csv';

export const PageHeader: React.FC<{
  title: string;
  description: string;
  actions?: React.ReactNode;
}> = ({ title, description, actions }) => (
  <div className="hd-page-header flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
    <div>
      <h1 className="text-xl font-bold tracking-tight text-white lg:text-2xl">{title}</h1>
      <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-400">{description}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const Panel: React.FC<React.PropsWithChildren<React.HTMLAttributes<HTMLElement>>> = ({ children, className = '', ...props }) => (
  <section {...props} className={`hd-panel rounded-2xl border border-slate-800 bg-slate-900/70 shadow-xl shadow-black/5 ${className}`}>
    {children}
  </section>
);

export const StatCard: React.FC<{ label: string; value: React.ReactNode; tone?: 'blue' | 'amber' | 'emerald' | 'rose' | 'violet' }> = ({ label, value, tone = 'blue' }) => {
  const colors = {
    blue: 'border-blue-500/25 bg-blue-500/5 text-blue-300',
    amber: 'border-amber-500/25 bg-amber-500/5 text-amber-300',
    emerald: 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300',
    rose: 'border-rose-500/25 bg-rose-500/5 text-rose-300',
    violet: 'border-violet-500/25 bg-violet-500/5 text-violet-300',
  };
  return (
    <div className={`hd-stat-card hd-stat-${tone} rounded-2xl border p-4 ${colors[tone]}`}>
      <div className="text-2xl font-bold text-white">{value}</div>
      <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider">{label}</div>
    </div>
  );
};

export const EmptyState: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="hd-empty-state rounded-2xl border border-dashed border-slate-800 px-5 py-10 text-center text-xs text-slate-500">
    {children}
  </div>
);

export const primaryButton = 'hd-button-primary rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40';
export const secondaryButton = 'hd-button-secondary rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-600 hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40';
export const dangerButton = 'hd-button-danger rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40';
export const inputClass = 'hd-field rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none';

export function exportCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function shortDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es-PA', { day: '2-digit', month: 'short', year: 'numeric' });
}

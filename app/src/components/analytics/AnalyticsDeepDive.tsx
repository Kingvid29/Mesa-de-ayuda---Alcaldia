import React, { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, CalendarRange, Link2, TimerReset } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { getTicketGroup, useOperations } from '../../context/OperationsContext';
import { Ticket } from '../../types';
import { isDefinitivelyResolved } from '../../lib/ticketPolicy';

function groupBy(rows: Ticket[], value: (ticket: Ticket) => string) {
  const map = new Map<string, number>();
  rows.forEach((ticket) => { const key = value(ticket) || 'Sin dato'; map.set(key, (map.get(key) || 0) + 1); });
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

const MetricBars: React.FC<{ title: string; description: string; rows: [string, number][]; onOpen?: (label: string) => void }> = ({ title, description, rows, onOpen }) => {
  const max = Math.max(1, ...rows.map((row) => row[1]));
  return <article className="hd-metric-card rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl"><div className="mb-4"><h3 className="text-sm font-bold text-white">{title}</h3><p className="text-[10px] text-slate-500">{description}</p></div><div className="space-y-3">{rows.slice(0, 8).map(([label, value]) => <button key={label} onClick={() => onOpen?.(label)} className="block w-full text-left"><div className="mb-1 flex justify-between text-[10px]"><span className="truncate text-slate-400">{label}</span><b className="text-slate-200">{value}</b></div><div className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-400 transition-all" style={{ width: `${Math.max(5, (value / max) * 100)}%` }} /></div></button>)}</div></article>;
};

export const AnalyticsDeepDive: React.FC = () => {
  const { setTicketFilter, setActiveTab } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const [period, setPeriod] = useState<'7d' | '30d' | 'year' | 'all'>('30d');
  const rows = useMemo(() => {
    if (period === 'all') return visibleTickets;
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 365;
    const newest = Math.max(...visibleTickets.map((ticket) => Date.parse(ticket.createdAt)).filter(Number.isFinite), Date.now());
    return visibleTickets.filter((ticket) => newest - Date.parse(ticket.createdAt) <= days * 86400000);
  }, [period, visibleTickets]);
  const open = (filter: Parameters<typeof setTicketFilter>[0]) => { setTicketFilter(filter); setActiveTab('tickets'); };
  const active = rows.filter((ticket) => !isDefinitivelyResolved(ticket));
  const age = groupBy(active, (ticket) => { const days = Math.max(0, Math.floor((Date.now() - Date.parse(ticket.createdAt)) / 86400000)); return days <= 1 ? '0–1 día' : days <= 3 ? '2–3 días' : days <= 7 ? '4–7 días' : 'Más de 7 días'; });
  const sla = groupBy(rows, (ticket) => ticket.slaStatus || (!['Resuelto', 'Cerrado'].includes(ticket.status) && new Date(ticket.dueDate) < new Date() ? 'Vencido' : 'Dentro'));
  const recurrence = [['Con incidente principal', rows.filter((ticket) => !!ticket.parentIncidentId).length], ['En investigación de problema', rows.filter((ticket) => !!ticket.problemId).length], ['Sin recurrencia vinculada', rows.filter((ticket) => !ticket.parentIncidentId && !ticket.problemId).length]] as [string, number][];
  return <section className="space-y-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="flex items-center gap-2 text-base font-bold text-white"><BarChart3 className="h-5 w-5 text-indigo-400" /> Analítica operativa detallada</h2><p className="text-[11px] text-slate-500">Cada barra permite abrir la bandeja de tickets relacionada cuando existe un filtro directo.</p></div><div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1">{(['7d', '30d', 'year', 'all'] as const).map((value) => <button key={value} onClick={() => setPeriod(value)} className={`rounded-lg px-3 py-1.5 text-[10px] font-semibold ${period === value ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>{value === 'year' ? 'Año' : value === 'all' ? 'Todo' : value.replace('d', ' días')}</button>)}</div></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[['Tickets del período', rows.length, 'text-blue-300', 'info'], ['Activos', active.length, 'text-amber-300', 'active'], ['Resueltos', rows.filter(isDefinitivelyResolved).length, 'text-emerald-300', 'resolved'], ['Esperando aprobación', rows.filter((ticket) => ticket.approval?.status === 'pending').length, 'text-violet-300', 'approval']].map(([label, value, color, tone]) => <div key={String(label)} data-metric-tone={tone} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"><b className={`text-2xl ${color}`}>{value}</b><span className="mt-1 block text-[10px] uppercase tracking-wider text-slate-500">{label}</span></div>)}</div>
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3"><MetricBars title="Tickets por estado" description="Acumulación por etapa operativa." rows={groupBy(rows, (ticket) => ticket.status)} onOpen={(label) => open({ status: label })} /><MetricBars title="Top categorías" description="Tipos de solicitud con mayor demanda." rows={groupBy(rows, (ticket) => ticket.category)} onOpen={(label) => open({ category: label })} /><MetricBars title="Carga por técnico" description="Distribución de tickets visibles." rows={groupBy(active, (ticket) => ticket.assignedTechnicianName || 'Sin asignar')} /><MetricBars title="Prioridad" description="Distribución por nivel de impacto." rows={groupBy(rows, (ticket) => ticket.priority)} onOpen={(label) => open({ priority: label })} /><MetricBars title="Canal de entrada" description="Correo, portal, manual o telefonía." rows={groupBy(rows, (ticket) => ticket.source)} /><MetricBars title="Ubicaciones con más reportes" description="Sedes con mayor demanda de soporte." rows={groupBy(rows, (ticket) => ticket.locationName)} /><MetricBars title="Antigüedad del backlog" description="Edad de tickets todavía activos." rows={age} /><MetricBars title="Estado operativo de SLA" description="Dentro, en riesgo, pausado o vencido." rows={sla} /><MetricBars title="Recurrencia e investigación" description="Relación con incidentes masivos y problemas." rows={recurrence} /></div>
    <div className="flex gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-[10px] text-slate-500"><TimerReset className="h-4 w-4 shrink-0 text-blue-400" /> Las métricas usan eventos registrados por el prototipo. MTTR, primera respuesta y CSAT serán exactos cuando la aplicación utilice un backend transaccional.</div>
  </section>;
};

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Bell, Download, MessageSquareText, Search, Sparkles } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { useOperations } from '../../context/OperationsContext';
import { exportCsv } from '../advanced/ui';

export const DashboardOperationsPanel: React.FC = () => {
  const { notifications, setActiveTab, setSelectedTicketId } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState('¿Qué necesitas revisar de la operación?');
  const [answerRows, setAnswerRows] = useState<typeof visibleTickets>([]);
  const active = visibleTickets.filter((ticket) => !['Resuelto', 'Cerrado'].includes(ticket.status));
  const counts = {
    reply: notifications.filter((item) => !item.read && item.type === 'user_reply').length,
    approval: visibleTickets.filter((ticket) => ticket.approval?.status === 'pending' || ticket.approval?.status === 'approved').length,
    urgent: active.filter((ticket) => ['Alta', 'Crítica'].includes(ticket.priority)).length,
    resumed: visibleTickets.filter((ticket) => ticket.status === 'Seguimiento' || ticket.tracking).length,
  };
  const attentionCards = [
    { label: 'Respuestas', value: counts.reply, color: 'text-blue-300', tone: 'info' },
    { label: 'Aprobaciones', value: counts.approval, color: 'text-emerald-300', tone: 'success' },
    { label: 'Alta / crítica', value: counts.urgent, color: 'text-rose-300', tone: 'danger' },
    { label: 'Seguimiento', value: counts.resumed, color: 'text-violet-300', tone: 'followup' },
  ];
  const ask = (value: string) => {
    const normalized = value.toLowerCase().trim();
    let rows = active;
    if (/vencid|sla/.test(normalized)) rows = active.filter((ticket) => ticket.slaStatus === 'Vencido' || new Date(ticket.dueDate) < new Date());
    else if (/aprob/.test(normalized)) rows = active.filter((ticket) => ticket.approval?.status === 'pending');
    else if (/urgente|alta|crít/.test(normalized)) rows = active.filter((ticket) => ['Alta', 'Crítica'].includes(ticket.priority));
    else if (/salida|visita/.test(normalized)) rows = active.filter((ticket) => ticket.requiresExternalVisit || ticket.possibleExternalVisit);
    else if (/hoy/.test(normalized)) rows = visibleTickets.filter((ticket) => ticket.createdAt.slice(0, 10) === new Date().toISOString().slice(0, 10));
    else if (/carga/.test(normalized)) {
      const counter = new Map<string, number>(); active.forEach((ticket) => counter.set(ticket.assignedTechnicianName || 'Sin asignar', (counter.get(ticket.assignedTechnicianName || 'Sin asignar') || 0) + 1));
      const ranked = [...counter.entries()].sort((a, b) => b[1] - a[1]);
      setAnswer(ranked.length ? `Mayor carga: ${ranked.map(([name, count]) => `${name} (${count})`).join(', ')}.` : 'No hay carga activa.'); setAnswerRows([]); return;
    }
    setAnswer(rows.length ? `Encontré ${rows.length} ticket(s) relacionados con “${value}”.` : `No encontré tickets relacionados con “${value}”.`);
    setAnswerRows(rows.slice(0, 5));
  };
  return <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
    <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl"><div className="flex items-start justify-between"><div><h2 className="flex items-center gap-2 text-sm font-bold text-white"><Bell className="h-4 w-4 text-rose-400" /> Necesita mi atención</h2><p className="mt-1 text-[10px] text-slate-500">Eventos recientes que requieren revisión o una acción de soporte.</p></div><button onClick={() => setActiveTab('attention')} className="text-[10px] font-semibold text-blue-400 hover:text-blue-300">Ver pendientes →</button></div><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{attentionCards.map(({ label, value, color, tone }) => <button key={label} data-attention-tone={tone} onClick={() => setActiveTab('attention')} className="hd-attention-card rounded-2xl border border-slate-800 bg-slate-950/50 p-3 text-left hover:bg-slate-800"><b className={`text-xl ${color}`}>{value}</b><span className="mt-1 block text-[9px] uppercase tracking-wide text-slate-500">{label}</span></button>)}</div></section>
    <section className="rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-950/30 to-slate-900 p-5 shadow-xl"><div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-bold text-white"><Sparkles className="h-4 w-4 text-indigo-400" /> Asistente de Mesa de Ayuda</h2><span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[9px] text-emerald-300">Datos del sistema</span></div><div className="mt-3 min-h-[48px] rounded-xl border border-indigo-500/15 bg-slate-950/40 p-3 text-[11px] text-indigo-100">{answer}</div>{answerRows.length > 0 && <div className="mt-2 space-y-1">{answerRows.map((ticket) => <button key={ticket.id} onClick={() => setSelectedTicketId(ticket.id)} className="flex w-full justify-between rounded-lg px-2 py-1.5 text-left text-[9px] text-slate-400 hover:bg-slate-800"><span className="truncate">{ticket.id} · {ticket.subject}</span><span>{ticket.status}</span></button>)}</div>}<div className="mt-3 flex flex-wrap gap-1.5">{['Tickets vencidos', 'Mayor carga', 'Resumen de hoy', 'Aprobaciones'].map((value) => <button key={value} onClick={() => ask(value)} className="rounded-full border border-indigo-500/20 bg-indigo-500/5 px-2 py-1 text-[9px] text-indigo-300">{value}</button>)}</div><form onSubmit={(event) => { event.preventDefault(); ask(query); }} className="mt-3 flex gap-2"><div className="relative flex-1"><Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-600" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pregunta por tickets, SLA o carga..." className="w-full rounded-xl border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-2 text-[10px] text-slate-300" /></div><button className="rounded-xl bg-indigo-600 px-3 text-[10px] font-semibold text-white">Consultar</button>{answerRows.length > 0 && <button type="button" onClick={() => exportCsv('reporte-asistente.csv', [['ID', 'Asunto', 'Estado', 'Prioridad'], ...answerRows.map((ticket) => [ticket.id, ticket.subject, ticket.status, ticket.priority])])} className="rounded-xl border border-slate-700 px-2 text-slate-400" title="Descargar reporte"><Download className="h-3.5 w-3.5" /></button>}</form></section>
  </div>;
};

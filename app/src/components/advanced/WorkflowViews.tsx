import React, { useMemo, useState } from 'react';
import { readPreference, writePreference } from '../../lib/storage';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  FileCheck2,
  MessageSquareText,
  Paperclip,
  PlayCircle,
  RotateCcw,
  UserRound,
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { useOperations } from '../../context/OperationsContext';
import { isDefinitivelyResolved } from '../../lib/ticketPolicy';
import { isOverdue, operationalSummary, slaSummary } from '../../lib/metrics';
import { Priority, Ticket } from '../../types';
import { EmptyState, inputClass, PageHeader, Panel, primaryButton, secondaryButton, StatCard, exportCsv, shortDate } from './ui';

type AttentionKind = 'reply' | 'approval' | 'urgent' | 'resumed' | 'evidence';
interface AttentionItem {
  id: string;
  ticketId: string;
  kind: AttentionKind;
  title: string;
  description: string;
  createdAt: string;
}

export const AttentionCenterView: React.FC = () => {
  const { notifications, currentUser, setSelectedTicketId, markNotificationRead, markAllNotificationsRead } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const storageKey = `helpdesk_v053_attention_read_${currentUser.id}`;
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(readPreference(storageKey) || '[]')); } catch { return new Set(); }
  });
  const [kind, setKind] = useState<AttentionKind | 'all'>('all');
  const [readFilter, setReadFilter] = useState<'unread' | 'read' | 'all'>('unread');

  const items = useMemo<AttentionItem[]>(() => {
    const notificationItems = notifications
      .filter((notification) => notification.ticketId && visibleTickets.some(ticket => ticket.id === notification.ticketId))
      .map((notification) => ({
        id: `notification:${notification.id}`,
        ticketId: notification.ticketId!,
        kind: notification.type === 'user_reply' ? 'reply' as const
          : notification.type === 'ai_alert' || notification.type === 'ticket_overdue' ? 'urgent' as const
          : notification.type === 'visit_changed' ? 'resumed' as const
          : 'evidence' as const,
        title: notification.title,
        description: notification.message,
        createdAt: notification.createdAt,
      }));
    const ticketItems = visibleTickets.flatMap((ticket) => {
      const result: AttentionItem[] = [];
      if (ticket.approval?.status === 'approved') result.push({
        id: `approval:${ticket.id}:${ticket.approval.approvedAt || 'approved'}`,
        ticketId: ticket.id,
        kind: 'approval',
        title: 'Aprobación recibida',
        description: `${ticket.approval.approvedBy || ticket.approval.approverName} autorizó continuar con ${ticket.id}.`,
        createdAt: ticket.approval.approvedAt || ticket.updatedAt,
      });
      if (ticket.approval?.status === 'pending') result.push({
        id: `approval-pending:${ticket.id}`,
        ticketId: ticket.id,
        kind: 'approval',
        title: ticket.approval.kind === 'solution' ? 'Solución pendiente de aprobación' : 'Aprobación pendiente',
        description: ticket.approval.kind === 'solution'
          ? `${ticket.id} tiene una solución propuesta por ${ticket.approval.requestedBy || ticket.assignedTechnicianName || 'el técnico'} para revisar.`
          : `${ticket.id} espera respuesta de ${ticket.approval.approverName}.`,
        createdAt: ticket.updatedAt,
      });
      if (['Alta', 'Crítica'].includes(ticket.priority) && !['Resuelto', 'Cerrado'].includes(ticket.status)) result.push({
        id: `urgent:${ticket.id}:${ticket.priority}`,
        ticketId: ticket.id,
        kind: 'urgent',
        title: `${ticket.priority === 'Crítica' ? 'Ticket crítico' : 'Alta prioridad'} · ${ticket.id}`,
        description: ticket.subject,
        createdAt: ticket.updatedAt,
      });
      if ((ticket.attachments?.length || 0) > 0) result.push({
        id: `evidence:${ticket.id}:${ticket.attachments.length}`,
        ticketId: ticket.id,
        kind: 'evidence',
        title: 'Evidencia disponible',
        description: `${ticket.id} tiene ${ticket.attachments.length} archivo(s) adjunto(s) para revisar.`,
        createdAt: ticket.updatedAt,
      });
      const lastMessage = ticket.messages?.at(-1);
      if (lastMessage && lastMessage.author !== currentUser.name && !lastMessage.internal) result.push({
        id: `reply:${ticket.id}:${lastMessage.id}`,
        ticketId: ticket.id,
        kind: 'reply',
        title: 'Nueva respuesta del usuario',
        description: lastMessage.text,
        createdAt: lastMessage.timestamp,
      });
      return result;
    });
    return [...notificationItems, ...ticketItems]
      .filter((item, index, rows) => rows.findIndex((candidate) => candidate.id === item.id) === index)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [currentUser.name, notifications, visibleTickets]);

  const markRead = (id: string) => {
    const next = new Set(readIds).add(id);
    setReadIds(next);
    writePreference(storageKey, JSON.stringify([...next]));
    if (id.startsWith('notification:')) markNotificationRead(id.replace('notification:', ''));
  };
  const markAll = () => {
    const next = new Set(items.map((item) => item.id));
    setReadIds(next);
    writePreference(storageKey, JSON.stringify([...next]));
    notifications.filter(item => item.ticketId && visibleTickets.some(ticket => ticket.id === item.ticketId)).forEach(item => markNotificationRead(item.id));
  };
  const rows = items.filter((item) => (kind === 'all' || item.kind === kind)
    && (readFilter === 'all' || (readFilter === 'read') === readIds.has(item.id)));
  const countBy = (value: AttentionKind) => items.filter((item) => item.kind === value && !readIds.has(item.id)).length;
  const icon = { reply: MessageSquareText, approval: FileCheck2, urgent: AlertTriangle, resumed: RotateCcw, evidence: Paperclip };

  return (
    <div className="space-y-6 p-4 lg:p-8">
      <PageHeader title="Necesita mi atención" description="Respuestas, autorizaciones, evidencia y casos urgentes que necesitan revisión." actions={<button onClick={markAll} className={secondaryButton}><Eye className="h-4 w-4" /> Marcar todo como visto</button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Respuestas nuevas" value={countBy('reply')} tone="blue" />
        <StatCard label="Aprobaciones" value={countBy('approval')} tone="emerald" />
        <StatCard label="Alta / crítica" value={countBy('urgent')} tone="rose" />
        <StatCard label="Reanudados" value={countBy('resumed')} tone="violet" />
        <StatCard label="Evidencias" value={countBy('evidence')} tone="amber" />
      </div>
      <Panel className="p-4">
        <div className="mb-4 flex flex-wrap gap-2">
          <select value={kind} onChange={(event) => setKind(event.target.value as AttentionKind | 'all')} className={inputClass}>
            <option value="all">Todos los avisos</option><option value="reply">Respuestas</option><option value="approval">Aprobaciones</option><option value="urgent">Alta / crítica</option><option value="resumed">Reanudados</option><option value="evidence">Evidencia</option>
          </select>
          <select value={readFilter} onChange={(event) => setReadFilter(event.target.value as typeof readFilter)} className={inputClass}>
            <option value="unread">No vistos</option><option value="all">Todos</option><option value="read">Vistos</option>
          </select>
        </div>
        <div className="space-y-2">
          {rows.length === 0 ? <EmptyState>No hay avisos que coincidan con los filtros.</EmptyState> : rows.map((item) => {
            const Icon = icon[item.kind];
            const read = readIds.has(item.id);
            return <button key={item.id} data-attention-kind={item.kind} onClick={() => { markRead(item.id); setSelectedTicketId(item.ticketId); }} className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${read ? 'border-slate-800 bg-slate-950/30 opacity-70' : 'border-blue-500/25 bg-blue-500/5 hover:bg-blue-500/10'}`}>
              <span className="rounded-xl bg-slate-800 p-2 text-blue-300"><Icon className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><b className="text-xs text-slate-100">{item.title}</b><small className="text-[10px] text-slate-500">{shortDate(item.createdAt)}</small></span><span className="mt-1 block truncate text-[11px] text-slate-400">{item.description}</span><span className="mt-2 block text-[10px] font-mono text-blue-400">{item.ticketId}</span></span>
            </button>;
          })}
        </div>
      </Panel>
    </div>
  );
};

export const PersonalView: React.FC = () => {
  const { currentUser, tickets, updateTicket, setSelectedTicketId } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const isReviewer = ['Administrador', 'Supervisor'].includes(currentUser.role);
  const createdByMe = (ticket: Ticket) => ticket.createdById === currentUser.id || ticket.createdByName === currentUser.name || ticket.history.some((item) => item.user === currentUser.name && /ticket creado/i.test(item.action));
  const assignedByMe = (ticket: Ticket) => ticket.assignedById === currentUser.id || ticket.assignedByName === currentUser.name || ticket.history.some((item) => item.user === currentUser.name && /asign/i.test(item.action));
  const created = isReviewer ? tickets.filter(createdByMe) : [];
  const awaitingMyReview = isReviewer ? tickets.filter((ticket) => ticket.status === 'Resuelto' && (assignedByMe(ticket) || createdByMe(ticket))) : [];
  const closedPersonal = isReviewer ? tickets.filter((ticket) => ticket.status === 'Cerrado' && (assignedByMe(ticket) || createdByMe(ticket))) : [];
  const mine = currentUser.role === 'Usuario' ? visibleTickets : isReviewer ? created : visibleTickets.filter((ticket) => ticket.assignedTechnicianName === currentUser.name);
  const active = mine.filter((ticket) => !['Resuelto', 'Cerrado'].includes(ticket.status));
  const reopenTicket = (ticket: Ticket) => {
    if (!isReviewer) return;
    const reason = window.prompt(`Motivo para reabrir ${ticket.id}:`)?.trim();
    if (!reason) return;
    updateTicket(ticket.id, { status: 'En Proceso', resolvedAt: null, closedAt: null, approval: undefined }, `Ticket reabierto por ${currentUser.name}. Motivo: ${reason}`);
  };
  const ticketRow = (ticket: Ticket, reopen = false) => <div key={ticket.id} data-ticket-status={ticket.status} data-ticket-priority={ticket.priority} data-ticket-overdue={isOverdue(ticket) ? 'true' : 'false'} className="grid grid-cols-[100px_1fr_auto] items-center gap-3 px-4 py-3 hover:bg-slate-800/50"><button onClick={() => setSelectedTicketId(ticket.id)} className="text-left font-mono text-[11px] text-blue-400 hover:underline">{ticket.id}</button><button onClick={() => setSelectedTicketId(ticket.id)} className="min-w-0 text-left"><b className="block truncate text-xs text-slate-200">{ticket.subject}</b><small className="text-[10px] text-slate-500">{ticket.assignedTechnicianName || 'Sin técnico'} · {ticket.locationName} · {ticket.priority}</small></button><div className="flex items-center gap-2"><span className={`rounded-full border px-2 py-1 text-[10px] ${ticket.status === 'Resuelto' ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : ticket.status === 'Cerrado' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-700 text-slate-300'}`}>{ticket.approval?.kind === 'solution' && ticket.approval.status === 'pending' ? 'Solución por aprobar' : ticket.status}</span>{reopen && <button onClick={() => reopenTicket(ticket)} className={`${secondaryButton} whitespace-nowrap`}><RotateCcw className="h-3.5 w-3.5" /> Reabrir</button>}</div></div>;
  return <div className="space-y-6 p-4 lg:p-8">
    <PageHeader title="Mi vista" description={`Bandeja personal de ${currentUser.name} · ${currentUser.role}.`} />
    <Panel className="flex items-center gap-4 p-5">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-lg font-bold text-white">{currentUser.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div>
      <div><h2 className="font-bold text-white">{currentUser.name}</h2><p className="text-xs text-slate-400">{currentUser.department}</p><span className="mt-2 inline-flex rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-300">{currentUser.role}</span></div>
    </Panel>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{isReviewer ? <><StatCard label="Creados por mí" value={created.length} /><StatCard label="Pendientes de mi revisión" value={awaitingMyReview.length} tone="amber" /><StatCard label="Cerrados personales" value={closedPersonal.length} tone="emerald" /><StatCard label="Activos creados" value={active.length} tone="violet" /></> : <><StatCard label="Asignados a mí" value={mine.length} /><StatCard label="Activos" value={active.length} tone="amber" /><StatCard label="En espera" value={mine.filter((ticket) => ['Pendiente', 'En Espera', 'Esperando aprobación'].includes(ticket.status)).length} tone="violet" /><StatCard label="Resueltos" value={mine.filter((ticket) => ticket.status === 'Resuelto').length} tone="emerald" /></>}</div>
    {isReviewer ? <>
      <Panel className="overflow-hidden"><div className="border-b border-slate-800 px-4 py-3"><b className="text-xs text-slate-200">Soluciones que debo revisar</b><p className="mt-1 text-[10px] text-slate-500">Tickets creados o asignados por ti que llegaron a Resuelto y todavía no están cerrados.</p></div><div className="divide-y divide-slate-800">{awaitingMyReview.length === 0 ? <div className="p-4"><EmptyState>No tienes soluciones pendientes de revisión.</EmptyState></div> : awaitingMyReview.map((ticket) => ticketRow(ticket))}</div></Panel>
      <Panel className="overflow-hidden"><div className="border-b border-slate-800 px-4 py-3 text-xs font-bold text-slate-200">Tickets creados por mí</div><div className="divide-y divide-slate-800">{created.length === 0 ? <div className="p-4"><EmptyState>No has creado tickets.</EmptyState></div> : created.map((ticket) => ticketRow(ticket))}</div></Panel>
      <Panel className="overflow-hidden"><div className="border-b border-slate-800 px-4 py-3"><b className="text-xs text-slate-200">Cerrados y disponibles para reapertura</b><p className="mt-1 text-[10px] text-slate-500">Puedes reabrirlos con una justificación si el problema reaparece.</p></div><div className="divide-y divide-slate-800">{closedPersonal.length === 0 ? <div className="p-4"><EmptyState>No tienes tickets cerrados en esta bandeja.</EmptyState></div> : closedPersonal.map((ticket) => ticketRow(ticket, true))}</div></Panel>
    </> : <Panel className="overflow-hidden"><div className="border-b border-slate-800 px-4 py-3 text-xs font-bold text-slate-200">Mis tickets activos</div><div className="divide-y divide-slate-800">{active.length === 0 ? <div className="p-4"><EmptyState>No tienes tickets activos.</EmptyState></div> : active.map((ticket) => ticketRow(ticket))}</div></Panel>}
  </div>;
};

export const FollowUpView: React.FC = () => {
  const { tickets, setSelectedTicketId } = useHelpDesk();
  const { isAdmin, reopenFollowUp, finalizeFollowUp } = useOperations();
  const rows = tickets.filter((ticket) => ticket.tracking || ticket.status === 'Seguimiento');
  const [solution, setSolution] = useState<Record<string, string>>({});
  if (!isAdmin) return <div className="p-8"><Panel className="p-8"><EmptyState>Acceso exclusivo para Administradores.</EmptyState></Panel></div>;
  return <div className="space-y-6 p-4 lg:p-8"><PageHeader title="Seguimiento" description="Control de cierres de jornada que todavía requieren una solución definitiva." />
    <Panel className="p-4"><div className="mb-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">Un cierre de jornada cuenta en el reporte operativo, pero no cierra definitivamente el ticket.</div>
      <div className="space-y-3">{rows.length === 0 ? <EmptyState>No hay casos en seguimiento.</EmptyState> : rows.map((ticket) => <article key={ticket.id} data-flow-tone="followup" className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><button onClick={() => setSelectedTicketId(ticket.id)} className="font-mono text-xs text-blue-400 hover:underline">{ticket.id}</button><h3 className="mt-1 text-sm font-semibold text-slate-100">{ticket.subject}</h3><p className="mt-1 text-[11px] text-slate-400">{ticket.followUp?.reason || 'Seguimiento operativo'} · Próxima revisión: {ticket.followUp?.nextDate || 'Sin fecha'}</p></div><span className="rounded-full bg-violet-500/10 px-2 py-1 text-[10px] text-violet-300">Seguimiento</span></div><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input value={solution[ticket.id] || ''} onChange={(event) => setSolution((values) => ({ ...values, [ticket.id]: event.target.value }))} placeholder="Solución definitiva..." className={`${inputClass} flex-1`} /><button onClick={() => reopenFollowUp(ticket.id)} className={secondaryButton}><PlayCircle className="h-4 w-4" /> Reabrir</button><button disabled={!solution[ticket.id]?.trim()} onClick={() => finalizeFollowUp(ticket.id, solution[ticket.id])} className={primaryButton}><CheckCircle2 className="h-4 w-4" /> Finalizar</button></div></article>)}</div>
    </Panel></div>;
};

export const ApprovalsView: React.FC = () => {
  const { tickets, updateTicket, setSelectedTicketId } = useHelpDesk();
  const { canApprove, canDecideApproval, decideApproval } = useOperations();
  const rows = tickets.filter((ticket) => ticket.approval?.status === 'pending' || (ticket.status === 'Resuelto' && !ticket.closedAt));
  if (!canApprove) return <div className="p-8"><Panel className="p-8"><EmptyState>Tu rol no tiene permiso para aprobar solicitudes o soluciones.</EmptyState></Panel></div>;
  return <div className="space-y-6 p-4 lg:p-8"><PageHeader title="Aprobaciones" description="Revisa autorizaciones internas y soluciones técnicas antes del cierre definitivo." />
    <div className="grid grid-cols-2 gap-3"><StatCard label="Pendientes" value={rows.length} tone="amber" /><StatCard label="Autorizadas" value={tickets.filter((ticket) => ticket.approval?.status === 'approved' || ticket.status === 'Cerrado').length} tone="emerald" /></div>
    <Panel className="p-4"><div className="space-y-3">{rows.length === 0 ? <EmptyState>No hay aprobaciones pendientes.</EmptyState> : rows.map((ticket) => {
      const isRequest = ticket.approval?.status === 'pending';
      const isSolutionReview = isRequest && ticket.approval?.kind === 'solution';
      const allowed = !isRequest || canDecideApproval(ticket);
      return <article key={ticket.id} data-flow-tone={isSolutionReview ? 'solution' : 'approval'} className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4"><div className="flex flex-col gap-3 lg:flex-row lg:items-center"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><button onClick={() => setSelectedTicketId(ticket.id)} className="font-mono text-xs text-blue-400 hover:underline">{ticket.id}</button>{isSolutionReview && <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] text-emerald-300">Solución por aprobar</span>}</div><h3 className="mt-1 truncate text-sm font-semibold text-slate-100">{ticket.subject}</h3><p className="mt-1 text-[11px] text-slate-400">{isSolutionReview ? `Propuesta por ${ticket.approval?.requestedBy || ticket.assignedTechnicianName || 'Técnico'}: ${ticket.solutionApplied || 'Sin detalle'}` : isRequest ? `Aprobador solicitado: ${ticket.approval?.approverName}${ticket.approval?.approverEmail ? ` · ${ticket.approval.approverEmail}` : ''}` : `Solución: ${ticket.solutionApplied || 'Pendiente de documentación'}`}</p>{isRequest && !allowed && <p className="mt-2 text-[10px] text-amber-300">Solo el aprobador autorizado puede decidir.</p>}</div><div className="flex gap-2"><button disabled={!allowed} onClick={() => isRequest ? decideApproval(ticket.id, false) : updateTicket(ticket.id, { status: 'En Proceso', resolvedAt: null }, 'Solución devuelta al técnico')} className={`${secondaryButton} disabled:opacity-40`}>{isSolutionReview ? 'Devolver solución' : 'Devolver'}</button><button disabled={!allowed} onClick={() => isRequest ? decideApproval(ticket.id, true) : updateTicket(ticket.id, { status: 'Cerrado' }, 'Solución aprobada y ticket cerrado')} className={`${primaryButton} disabled:opacity-40`}><CheckCircle2 className="h-4 w-4" /> {isSolutionReview ? 'Aprobar y cerrar' : 'Aprobar'}</button></div></div></article>;
    })}</div></Panel></div>;
};

export const ReportsView: React.FC = () => {
  const { tickets, currentUser, technicians } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const rows = currentUser.role === 'Técnico' ? visibleTickets : tickets;
  const active = rows.filter((ticket) => !isDefinitivelyResolved(ticket));
  const resolved = rows.filter(isDefinitivelyResolved);
  const summary = operationalSummary(rows);
  const slaResult = slaSummary(rows);
  const met = slaResult.met, sla = slaResult.percent ?? 0;
  const exportRows = () => exportCsv('reporte-mesa-ayuda.csv', [['ID', 'Asunto', 'Solicitante', 'Técnico', 'Estado', 'Prioridad', 'Sede', 'Creado', 'Cierre de jornada', 'Próximo seguimiento', 'Solución por aprobar', 'Resolución definitiva'], ...rows.map((ticket) => [ticket.id, ticket.subject, ticket.applicantName, ticket.assignedTechnicianName, ticket.status, ticket.priority, ticket.locationName, ticket.createdAt, ticket.followUp?.closedAt, ticket.followUp?.nextDate, ticket.approval?.kind === 'solution' && ticket.approval.status === 'pending' ? 'Sí' : 'No', isDefinitivelyResolved(ticket) ? 'Sí' : 'No'])]);
  return <div className="space-y-6 p-4 lg:p-8"><PageHeader title="Reportes" description={currentUser.role === 'Técnico' ? 'Resumen de tus tickets y los de tu grupo.' : 'Resumen general de la operación y cumplimiento.'} actions={<><button onClick={() => window.print()} className={secondaryButton}>Imprimir</button><button onClick={exportRows} className={primaryButton}><Download className="h-4 w-4" /> Exportar CSV</button></>} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Recibidos hoy" value={summary.received} /><StatCard label="Atendidos hoy" value={summary.attended} tone="emerald" /><StatCard label="Cumplimiento de jornada" value={summary.completion === null ? 'Sin casos' : `${summary.completion}%`} tone="blue" /><StatCard label="Soluciones por aprobar" value={summary.awaitingReview} tone="amber" /><StatCard label="Activos" value={active.length} tone="amber" /><StatCard label="Resueltos definitivamente" value={resolved.length} tone="emerald" /><StatCard label="Seguimiento" value={summary.followUp} tone="violet" /><StatCard label="SLA evaluado" value={slaResult.percent === null ? 'Sin datos' : `${sla}%`} tone={sla >= 85 ? 'emerald' : 'rose'} /></div>
    <div className="grid gap-4 lg:grid-cols-2"><Panel className="p-4"><h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-300">Carga por técnico</h2>{technicians.map((technician) => { const count = rows.filter((ticket) => ticket.assignedTechnicianId === technician.id && !isDefinitivelyResolved(ticket)).length; return <div key={technician.id} className="mb-3"><div className="mb-1 flex justify-between text-[11px]"><span className="text-slate-300">{technician.name}</span><b className="text-white">{count}</b></div><div className="h-1.5 rounded-full bg-slate-800"><div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, count * 16)}%` }} /></div></div>; })}</Panel><Panel className="p-4"><h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-300">Cumplimiento SLA</h2><div className="flex items-end gap-3"><strong className="text-5xl text-white">{slaResult.percent == null ? '—' : `${sla}%`}</strong><span className="pb-1 text-xs text-slate-400">{met} de {slaResult.evaluated} tickets evaluables dentro del objetivo</span></div><div className="mt-5 h-3 rounded-full bg-slate-800"><div className={`h-full rounded-full ${sla >= 85 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${sla}%` }} /></div></Panel></div>
  </div>;
};

export const UserPortalView: React.FC = () => {
  const { currentUser, addTicket, articles, setSelectedTicketId } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const [form, setForm] = useState({ subject: '', category: 'Hardware', description: '' });
  const [files, setFiles] = useState<File[]>([]);
  const [message, setMessage] = useState('');
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.subject.trim() || !form.description.trim()) return;
    const ticket = addTicket({
      subject: form.subject,
      initialRequirement: form.description,
      category: form.category,
      applicantName: currentUser.name,
      applicantEmail: currentUser.email,
      affectedCollaborator: currentUser.name,
      source: 'Portal Web',
      sourceChannel: 'Portal',
      attachments: files.map((file) => ({ id: `ATT-${Date.now()}-${file.name}`, name: file.name, size: `${Math.ceil(file.size / 1024)} KB`, type: file.type })),
    });
    setForm({ subject: '', category: 'Hardware', description: '' }); setFiles([]); setMessage(`Solicitud ${ticket.id} creada correctamente.`);
  };
  return <div className="space-y-6 p-4 lg:p-8"><PageHeader title={`Hola, ${currentUser.name}`} description="Consulta tus solicitudes, responde al equipo técnico o crea un nuevo reporte desde el portal de autoservicio." />
    <div className="grid gap-5 xl:grid-cols-[1.3fr_.7fr]"><div className="space-y-5"><Panel className="overflow-hidden"><div className="border-b border-slate-800 px-4 py-3 text-xs font-bold text-slate-200">Mis solicitudes</div><div className="divide-y divide-slate-800">{visibleTickets.length === 0 ? <div className="p-4"><EmptyState>No tienes solicitudes registradas.</EmptyState></div> : visibleTickets.map((ticket) => <button key={ticket.id} data-ticket-status={ticket.status} data-ticket-priority={ticket.priority} data-ticket-overdue={isOverdue(ticket) ? 'true' : 'false'} onClick={() => setSelectedTicketId(ticket.id)} className="grid w-full grid-cols-[95px_1fr_auto] gap-3 px-4 py-3 text-left hover:bg-slate-800/50"><span className="font-mono text-[11px] text-blue-400">{ticket.id}</span><span><b className="block truncate text-xs text-slate-200">{ticket.subject}</b><small className="text-[10px] text-slate-500">{shortDate(ticket.createdAt)} · {ticket.assignedTechnicianName || 'Por asignar'}</small></span><span className="text-[10px] text-slate-300">{ticket.status}</span></button>)}</div></Panel>
      <Panel id="portal-create-request" className="scroll-mt-20 p-5"><h2 className="mb-1 text-sm font-bold text-white">Crear solicitud</h2><p className="mb-4 text-[11px] text-slate-400">Describe el inconveniente y adjunta evidencia si es necesario.</p><form onSubmit={submit} className="space-y-3"><input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder="¿Qué problema tienes?" className={`${inputClass} w-full`} /><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className={`${inputClass} w-full`}><option>Hardware</option><option>Redes</option><option>Colaboración</option><option>Identidad y Accesos</option><option>Software Corporativo</option></select><textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={5} placeholder="Describe el problema..." className={`${inputClass} w-full resize-none`} /><label className="block rounded-xl border border-dashed border-slate-700 p-3 text-[11px] text-slate-400"><Paperclip className="mr-2 inline h-4 w-4" /> Adjuntar evidencia<input type="file" multiple className="mt-2 block w-full text-[10px]" onChange={(event) => setFiles(Array.from(event.target.files || []))} /></label><div className="flex items-center gap-3"><button className={primaryButton}>Enviar solicitud</button>{message && <span className="text-[11px] text-emerald-400">{message}</span>}</div></form></Panel></div>
      <Panel className="h-fit p-4"><h2 className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-200"><UserRound className="h-4 w-4 text-blue-400" /> Base de conocimiento</h2><div className="space-y-2">{articles.slice(0, 6).map((article) => <article key={article.id} className="rounded-xl border border-slate-800 bg-slate-950/50 p-3"><b className="text-xs text-slate-200">{article.title}</b><p className="mt-1 line-clamp-2 text-[10px] text-slate-500">{article.summary}</p></article>)}</div></Panel></div>
  </div>;
};

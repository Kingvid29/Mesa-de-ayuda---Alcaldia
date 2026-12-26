import type { Ticket, ExternalVisit, DashboardStats } from '../types';
import { isDefinitivelyResolved } from './ticketPolicy';

// One definition for dashboard numbers and scoped views; zero remains zero.
export function dashboardStats(tickets: Ticket[], externalVisits: ExternalVisit[]): DashboardStats {
    const todayStr = localDay();
    const openTickets = tickets.filter((t) => !isDefinitivelyResolved(t)).length;
    const newTickets = tickets.filter((t) => t.status === 'Nuevo').length;
    const assignedTickets = tickets.filter((t) => t.status === 'Asignado').length;
    const inProgressTickets = tickets.filter((t) => t.status === 'En Proceso').length;
    const pendingTickets = tickets.filter((t) => t.status === 'Pendiente').length;
    const waitingTickets = tickets.filter((t) => t.status === 'En Espera').length;
    const resolvedTickets = tickets.filter((t) => t.status === 'Resuelto' && isDefinitivelyResolved(t)).length;
    const closedTickets = tickets.filter((t) => t.status === 'Cerrado').length;
    const overdueTickets = tickets.filter((t) => isOverdue(t)).length;

    const ticketsRequiringVisit = tickets.filter((t) => t.requiresExternalVisit || t.possibleExternalVisit).length;
    const pendingVisits = externalVisits.filter((v) => 
      ['Pendiente', 'Programada', 'Técnico asignado', 'En camino', 'En sitio', 'En atención'].includes(v.status)
    ).length;
    const completedVisits = externalVisits.filter((v) => v.status === 'Resuelta').length;
    const unassignedTickets = tickets.filter((t) => !t.assignedTechnicianId && t.status !== 'Cerrado' && t.status !== 'Resuelto').length;
    
    const createdToday = tickets.filter((t) => localDay(t.createdAt) === todayStr).length;
    const resolved = tickets.filter(isDefinitivelyResolved);
    const resolvedToday = resolved.filter((t) => localDay(t.closedAt || t.resolvedAt || '') === todayStr).length;
    const durations = resolved.map(t => (new Date(t.closedAt || t.resolvedAt || '').getTime() - new Date(t.createdAt).getTime()) / 3600000).filter(n => Number.isFinite(n) && n >= 0);

    return {
      openTickets,
      newTickets,
      assignedTickets,
      inProgressTickets,
      pendingTickets,
      waitingTickets,
      resolvedTickets,
      closedTickets,
      overdueTickets,
      ticketsRequiringVisit,
      pendingVisits,
      completedVisits,
      unassignedTickets,
      createdToday,
      resolvedToday,
      averageResolutionHours: durations.length ? Number((durations.reduce((sum, n) => sum + n, 0) / durations.length).toFixed(1)) : 0,
    };
}

export function localDay(value: string | Date = new Date()): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isOverdue(ticket: Ticket, now = Date.now()): boolean {
  if (isDefinitivelyResolved(ticket) || ticket.slaStatus === 'Pausado') return false;
  return ticket.slaStatus === 'Vencido' || new Date(ticket.dueDate).getTime() < now;
}

export function operationalSummary(tickets: Ticket[], day = localDay()) {
  const received = tickets.filter(ticket => localDay(ticket.createdAt) === day);
  const attended = received.filter(ticket => wasAttendedOn(ticket, day));
  return {
    received: received.length, attended: attended.length,
    completion: received.length ? Math.round(attended.length / received.length * 100) : null,
    followUp: tickets.filter(ticket => ticket.tracking && !isDefinitivelyResolved(ticket)).length,
    awaitingReview: tickets.filter(ticket => ticket.approval?.kind === 'solution' && ticket.approval.status === 'pending').length,
    definitive: tickets.filter(isDefinitivelyResolved).length,
  };
}

// Keep earlier workdays visible when the next follow-up replaces the current one.
export function wasAttendedOn(ticket: Ticket, day: string): boolean {
  return Boolean(ticket.operationalEvents?.some(event => localDay(event.at) === day))
    || localDay(ticket.followUp?.closedAt || '') === day
    || (ticket.approval?.kind === 'solution' && localDay(ticket.approval.requestedAt || '') === day)
    || (isDefinitivelyResolved(ticket) && localDay(ticket.closedAt || ticket.resolvedAt || '') === day);
}

export function slaSummary(tickets: Ticket[], now = Date.now()) {
  const evaluated = tickets.filter(ticket => ticket.slaStatus !== 'Pausado' && Number.isFinite(new Date(ticket.dueDate).getTime()));
  const met = evaluated.filter(ticket => {
    const end = isDefinitivelyResolved(ticket) ? new Date(ticket.closedAt || ticket.resolvedAt || '').getTime() : now;
    return Number.isFinite(end) && end <= new Date(ticket.dueDate).getTime();
  }).length;
  return { met, evaluated: evaluated.length, percent: evaluated.length ? Math.round(met / evaluated.length * 100) : null };
}

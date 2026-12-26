import type { Ticket, User } from '../types';

export function isDefinitivelyResolved(ticket: Ticket): boolean {
  return ['Resuelto', 'Cerrado'].includes(ticket.status)
    && ticket.approval?.status !== 'pending'
    && !(ticket.approval?.kind === 'solution' && ticket.approval.status !== 'approved');
}

export function canReviewApproval(ticket: Ticket, user: User): boolean {
  if (!user.active || ticket.approval?.status !== 'pending') return false;
  if (user.role === 'Administrador') return true;
  if (user.role !== 'Supervisor') return false;
  return ticket.approval.kind === 'solution'
    || ticket.approval.approverName.trim().toLowerCase() === user.name.trim().toLowerCase()
    || Boolean(ticket.approval.approverEmail.trim()
      && ticket.approval.approverEmail.trim().toLowerCase() === user.email.trim().toLowerCase());
}

// Enforce the same local policy for the detail form, chat, visits and batch actions.
export function prepareTicketUpdate(ticket: Ticket, updates: Partial<Ticket>, user: User): Partial<Ticket> | null {
  if (!user.active || user.role === 'Usuario') return null;
  const next = { ...updates };
  for (const field of ['id', 'ticketNumber', 'createdAt', 'createdById', 'createdByName', 'history', 'operationalEvents'] as const) delete next[field];
  if (user.role === 'Técnico') {
    if (ticket.assignedTechnicianName !== user.name || isDefinitivelyResolved(ticket)) return null;
    const proposal = next.approval?.kind === 'solution' && next.approval.status === 'pending'
      && Boolean(next.solutionApplied?.trim()) && ticket.approval?.status !== 'pending';
    const allowed = new Set<keyof Ticket>(['diagnosis', 'solutionApplied', 'validationsPerformed', 'messages']);
    if (proposal) {
      allowed.add('approval'); allowed.add('status'); allowed.add('slaStatus');
      next.status = 'Resuelto';
      next.slaStatus = 'Pausado';
      next.approval = { required: true, status: 'pending', kind: 'solution', approverName: 'Supervisor o Administrador', approverEmail: '', requestedBy: user.name, requestedAt: new Date().toISOString() };
    }
    for (const key of Object.keys(next) as (keyof Ticket)[]) if (!allowed.has(key)) delete next[key];
  }
  const decision = next.approval && next.approval.status !== 'pending';
  if (decision && !canReviewApproval(ticket, user)) return null;
  if (ticket.approval?.status === 'pending' && !decision) {
    // Only additional conversation is allowed while the submitted work is locked.
    return next.messages ? { messages: next.messages } : null;
  }
  if (decision && ticket.approval) {
    const approved = next.approval!.status === 'approved';
    next.approval = { ...ticket.approval, status: approved ? 'approved' : 'rejected', approvedBy: user.name, approvedAt: new Date().toISOString() };
    next.status = ticket.approval.kind === 'solution' ? (approved ? 'Cerrado' : 'En Proceso') : (approved ? 'En Proceso' : 'En Espera');
    next.slaStatus = ticket.approval.kind === 'solution' && approved ? 'Cumplido' : approved || ticket.approval.kind === 'solution' ? 'Dentro' : 'Pausado';
  }
  if (next.status === 'Cerrado' && !['Administrador', 'Supervisor'].includes(user.role)) return null;
  if (next.status && ['Resuelto', 'Cerrado'].includes(next.status) && !(next.solutionApplied ?? ticket.solutionApplied).trim()) return null;
  return Object.keys(next).length ? next : null;
}

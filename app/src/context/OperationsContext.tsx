import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AutomationRule,
  MajorIncident,
  ProblemRecord,
  RuleEvaluation,
  TechnicalGroup,
  Ticket,
  TicketMessage,
  TicketMessageType,
} from '../types';
import { useHelpDesk } from './HelpDeskContext';
import { canReviewApproval, isDefinitivelyResolved } from '../lib/ticketPolicy';
import { persistValue, readStoredValue } from '../lib/storage';

const PREFIX = 'helpdesk_v053_';

function readStored<T>(key: string, fallback: T): T {
  return readStoredValue(`${PREFIX}${key}`, fallback);
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const DEFAULT_GROUPS: TechnicalGroup[] = [
  {
    id: 'GRP-SOPORTE',
    name: 'Soporte Técnico',
    description: 'Atención a usuario, hardware, impresión, correo y accesos.',
    members: ['Kenneth Prado', 'Alejandro Morales', 'Sofia Castro'],
    categories: ['Hardware', 'Colaboración', 'Identidad y Accesos', 'Software Corporativo'],
    active: true,
  },
  {
    id: 'GRP-TELECOM',
    name: 'Telecomunicaciones',
    description: 'Red, telefonía, conectividad e infraestructura física.',
    members: ['Roberto Gómez'],
    categories: ['Redes', 'Infraestructura', 'Comunicaciones'],
    active: true,
  },
  {
    id: 'GRP-SEGURIDAD',
    name: 'Seguridad Informática',
    description: 'Incidentes y solicitudes relacionadas con ciberseguridad.',
    members: ['Valeria Santos'],
    categories: ['Seguridad'],
    active: true,
  },
];

const DEFAULT_RULES: AutomationRule[] = [
  {
    id: 'RULE-001',
    name: 'Accesos ARI requieren aprobación',
    enabled: true,
    field: 'subject',
    operator: 'contains',
    value: 'ARI',
    actions: { category: 'Identidad y Accesos', group: 'Soporte Técnico', approver: 'Persona Demo 8' },
  },
  {
    id: 'RULE-002',
    name: 'Conectividad a Telecomunicaciones',
    enabled: true,
    field: 'description',
    operator: 'contains',
    value: 'internet',
    actions: { category: 'Redes', group: 'Telecomunicaciones', priority: 'Alta' },
  },
  {
    id: 'RULE-003',
    name: 'Impresoras a soporte',
    enabled: true,
    field: 'subject',
    operator: 'contains',
    value: 'impresora',
    actions: { category: 'Hardware', group: 'Soporte Técnico' },
  },
  {
    id: 'RULE-004',
    name: 'Alertas de seguridad',
    enabled: true,
    field: 'description',
    operator: 'contains',
    value: 'phishing',
    actions: { category: 'Seguridad', group: 'Seguridad Informática', priority: 'Crítica' },
  },
];

const DEFAULT_PROBLEMS: ProblemRecord[] = [
  {
    id: 'PRB-2026-0001',
    title: 'Fallas recurrentes de conectividad física',
    description: 'Varios reportes apuntan a degradación de switches, PoE o cableado en sedes externas.',
    category: 'Infraestructura',
    group: 'Telecomunicaciones',
    location: 'Sedes municipales',
    status: 'Investigando',
    rootCause: '',
    workaround: 'Validar puerto, energía, patch cord y conectividad antes de reemplazar el equipo.',
    correctiveAction: '',
    ticketIds: ['TK-1045', 'TK-1039'],
    incidentIds: [],
    owner: 'Roberto Gómez',
    createdAt: '2026-08-31T09:00:00.000Z',
    rootConfirmed: false,
  },
];

export type ControlledAction =
  | 'waitUser'
  | 'resume'
  | 'priorityHigh'
  | 'changePriority'
  | 'reassignGroup'
  | 'requestApproval'
  | 'linkIncident';

interface OperationsContextType {
  rules: AutomationRule[];
  problems: ProblemRecord[];
  majorIncidents: MajorIncident[];
  groups: TechnicalGroup[];
  visibleTickets: Ticket[];
  canApprove: boolean;
  canDecideApproval: (ticket: Ticket) => boolean;
  isAdmin: boolean;
  evaluateRules: (data: Partial<Ticket> & { description?: string; location?: string }) => RuleEvaluation;
  saveRule: (rule: Omit<AutomationRule, 'id'> & { id?: string }) => void;
  toggleRule: (id: string) => void;
  saveProblem: (problem: Omit<ProblemRecord, 'id' | 'createdAt' | 'rootConfirmed'> & { id?: string; rootConfirmed?: boolean }) => void;
  updateProblem: (id: string, updates: Partial<ProblemRecord>) => void;
  createProblemFromTicket: (ticketId: string) => string | null;
  incidentCandidates: { key: string; title: string; location: string; signature: string; ticketIds: string[] }[];
  createMajorIncident: (candidateKey: string) => string | null;
  createProblemFromIncident: (incidentId: string) => string | null;
  addTicketMessage: (ticketId: string, text: string, type: TicketMessageType, internal?: boolean, files?: File[]) => void;
  submitSolutionForApproval: (ticketId: string, solution: string) => void;
  requestApproval: (ticketId: string, approverName: string, approverEmail?: string, reason?: string) => void;
  decideApproval: (ticketId: string, approved: boolean) => void;
  closeDayForFollowUp: (ticketId: string, reason: string, nextDate: string, note: string) => void;
  reopenFollowUp: (ticketId: string) => void;
  finalizeFollowUp: (ticketId: string, solution: string) => void;
  applyControlledAction: (ticketId: string, action: ControlledAction, target: string, reason: string) => void;
}

const OperationsContext = createContext<OperationsContextType | undefined>(undefined);

function ticketGroup(ticket: Ticket) {
  if (ticket.assignedGroup) return ticket.assignedGroup;
  if (['Redes', 'Infraestructura', 'Comunicaciones'].includes(ticket.category)) return 'Telecomunicaciones';
  if (ticket.category === 'Seguridad') return 'Seguridad Informática';
  return 'Soporte Técnico';
}

function rootLocation(location: string) {
  return String(location || 'Sin ubicación').split(/[-›>]/)[0].trim() || 'Sin ubicación';
}

function incidentSignature(ticket: Ticket) {
  const value = `${ticket.category} ${ticket.subject} ${ticket.initialRequirement}`.toLowerCase();
  if (/internet|red|switch|wifi|wi-fi|conectividad|poe/.test(value)) return 'Interrupción de red';
  if (/impresora|imprimir|zebra/.test(value)) return 'Falla de impresión';
  if (/outlook|correo|m365|credencial/.test(value)) return 'Falla de correo';
  if (/telefon|extensión|extension/.test(value)) return 'Falla de telefonía';
  return ticket.category || 'Incidente general';
}

export const OperationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tickets, currentUser, updateTicket, addAuditEntry } = useHelpDesk();
  const [rules, setRules] = useState(() => readStored('rules', DEFAULT_RULES));
  const [problems, setProblems] = useState(() => readStored('problems', DEFAULT_PROBLEMS));
  const [majorIncidents, setMajorIncidents] = useState<MajorIncident[]>(() => readStored('incidents', []));
  const [groups] = useState(() => readStored('groups', DEFAULT_GROUPS));

  useEffect(() => persistValue(`${PREFIX}rules`, rules), [rules]);
  useEffect(() => persistValue(`${PREFIX}problems`, problems), [problems]);
  useEffect(() => persistValue(`${PREFIX}incidents`, majorIncidents), [majorIncidents]);
  useEffect(() => persistValue(`${PREFIX}groups`, groups), [groups]);

  const isAdmin = currentUser.role === 'Administrador';
  const canApprove = isAdmin || currentUser.role === 'Supervisor';
  const canManageWorkflow = isAdmin || currentUser.role === 'Supervisor' || currentUser.role === 'Mesa de Ayuda';
  const canWorkTicket = (ticket: Ticket) => currentUser.role !== 'Usuario'
    && (currentUser.role !== 'Técnico' || (ticket.assignedTechnicianName === currentUser.name && !isDefinitivelyResolved(ticket)));
  const canDecideApproval = (ticket: Ticket) => {
    return canReviewApproval(ticket, currentUser);
  };

  const visibleTickets = useMemo(() => {
    if (isAdmin || currentUser.role === 'Supervisor' || currentUser.role === 'Mesa de Ayuda') return tickets;
    if (currentUser.role === 'Usuario') {
      return tickets.filter((ticket) => ticket.applicantEmail === currentUser.email || ticket.applicantName === currentUser.name);
    }
    const group = currentUser.technicalGroup || 'Soporte Técnico';
    return tickets.filter((ticket) => ticket.assignedTechnicianName === currentUser.name || ticketGroup(ticket) === group);
  }, [currentUser, isAdmin, tickets]);

  const evaluateRules = (data: Partial<Ticket> & { description?: string; location?: string }): RuleEvaluation => {
    const source: Record<AutomationRule['field'], string> = {
      subject: data.subject || '',
      category: data.category || '',
      location: data.location || data.locationName || '',
      description: data.description || data.initialRequirement || '',
    };
    const matches = rules.filter((rule) => {
      if (!rule.enabled) return false;
      const field = source[rule.field].trim().toLowerCase();
      const expected = rule.value.trim().toLowerCase();
      return rule.operator === 'equals' ? field === expected : field.includes(expected);
    });
    const result = matches.reduce<RuleEvaluation>((current, rule) => ({
      matches,
      category: rule.actions.category || current.category,
      group: rule.actions.group || current.group,
      priority: rule.actions.priority || current.priority,
      approver: rule.actions.approver || current.approver,
    }), { matches });
    const ariText = `${data.subject || ''} ${data.description || ''} ${data.initialRequirement || ''} ${data.category || ''} ${data.service || ''}`;
    if (/\bARI\b|Sistema ARI/i.test(ariText)) return { ...result, category: result.category || 'Identidad y Accesos', group: result.group || 'Soporte Técnico', approver: 'Persona Demo 8', approverEmail: 'olmedo.rodriguez@empresa.com' };
    return result;
  };

  const saveRule: OperationsContextType['saveRule'] = (rule) => {
    if (!isAdmin) return;
    const record: AutomationRule = { ...rule, id: rule.id || uid('RULE') };
    setRules((rows) => rows.some((item) => item.id === record.id)
      ? rows.map((item) => item.id === record.id ? record : item)
      : [record, ...rows]);
    addAuditEntry('Configuración de regla automática', 'automation_rules', record.id, undefined, record.name);
  };

  const toggleRule = (id: string) => {
    if (!isAdmin) return;
    setRules((rows) => rows.map((rule) => rule.id === id ? { ...rule, enabled: !rule.enabled } : rule));
    addAuditEntry('Cambio de regla automática', 'automation_rules', id);
  };

  const saveProblem: OperationsContextType['saveProblem'] = (problem) => {
    if (!canManageWorkflow) return;
    const id = problem.id || `PRB-${new Date().getFullYear()}-${String(problems.length + 1).padStart(4, '0')}`;
    const record: ProblemRecord = {
      ...problem,
      id,
      createdAt: new Date().toISOString(),
      rootConfirmed: problem.rootConfirmed || false,
    };
    setProblems((rows) => rows.some((item) => item.id === id)
      ? rows.map((item) => item.id === id ? record : item)
      : [record, ...rows]);
    record.ticketIds.forEach((ticketId) => updateTicket(ticketId, { problemId: id }, `Vinculado al problema ${id}`));
    addAuditEntry('Registro de problema', 'problems', id, undefined, record.title);
  };

  const updateProblem = (id: string, updates: Partial<ProblemRecord>) => {
    if (currentUser.role === 'Usuario') return;
    setProblems((rows) => rows.map((problem) => {
      if (problem.id !== id) return problem;
      const requestedStatus = updates.status || problem.status;
      if (requestedStatus === 'Resuelto' && !canApprove) return { ...problem, ...updates, status: 'Investigando' };
      if (requestedStatus === 'Resuelto' && !(updates.rootCause || problem.rootCause) ) return problem;
      return {
        ...problem,
        ...updates,
        rootConfirmed: requestedStatus === 'Causa raíz identificada' || requestedStatus === 'Resuelto'
          ? canApprove
          : updates.rootConfirmed ?? problem.rootConfirmed,
      };
    }));
    addAuditEntry('Actualización de problema', 'problems', id, undefined, updates.status || 'Investigación actualizada');
  };

  const createProblemFromTicket = (ticketId: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || !canManageWorkflow || ticket.approval?.status === 'pending') return null;
    const existing = problems.find((problem) => problem.ticketIds.includes(ticketId));
    if (existing) return existing.id;
    const related = tickets
      .filter((item) => item.id !== ticketId && (item.category === ticket.category || rootLocation(item.locationName) === rootLocation(ticket.locationName)))
      .slice(0, 4)
      .map((item) => item.id);
    const id = `PRB-${new Date().getFullYear()}-${String(problems.length + 1).padStart(4, '0')}`;
    saveProblem({
      id,
      title: `Recurrencia: ${ticket.subject}`,
      description: `Investigación creada desde ${ticket.id} por similitud de categoría, activo o ubicación.`,
      category: ticket.category,
      group: ticketGroup(ticket),
      location: rootLocation(ticket.locationName),
      status: 'Investigando',
      rootCause: '',
      workaround: ticket.solutionApplied || '',
      correctiveAction: '',
      ticketIds: [ticket.id, ...related],
      incidentIds: [],
      owner: ticket.assignedTechnicianName || currentUser.name,
    });
    return id;
  };

  const incidentCandidates = useMemo(() => {
    const groupsByKey = new Map<string, Ticket[]>();
    visibleTickets
      .filter((ticket) => !['Resuelto', 'Cerrado'].includes(ticket.status) && !ticket.parentIncidentId)
      .forEach((ticket) => {
        const location = rootLocation(ticket.locationName);
        const signature = incidentSignature(ticket);
        const key = `${location}::${signature}`;
        groupsByKey.set(key, [...(groupsByKey.get(key) || []), ticket]);
      });
    return [...groupsByKey.entries()]
      .filter(([, rows]) => rows.length >= 2)
      .map(([key, rows]) => ({
        key,
        title: `${incidentSignature(rows[0])} en ${rootLocation(rows[0].locationName)}`,
        location: rootLocation(rows[0].locationName),
        signature: incidentSignature(rows[0]),
        ticketIds: rows.map((ticket) => ticket.id),
      }));
  }, [visibleTickets]);

  const createMajorIncident = (candidateKey: string) => {
    if (!canManageWorkflow) return null;
    const candidate = incidentCandidates.find((item) => item.key === candidateKey);
    if (!candidate) return null;
    const id = `INC-${new Date().getFullYear()}-${String(majorIncidents.length + 1).padStart(4, '0')}`;
    const record: MajorIncident = {
      id,
      title: candidate.title,
      signature: candidate.signature,
      location: candidate.location,
      group: /red|conectividad|telefon/i.test(candidate.signature) ? 'Telecomunicaciones' : 'Soporte Técnico',
      status: 'Abierto',
      ticketIds: candidate.ticketIds,
      createdAt: new Date().toISOString(),
    };
    setMajorIncidents((rows) => [record, ...rows]);
    candidate.ticketIds.forEach((ticketId) => updateTicket(ticketId, { parentIncidentId: id }, `Vinculado al incidente principal ${id}`));
    addAuditEntry('Incidente masivo creado', 'major_incidents', id, undefined, record.title);
    return id;
  };

  const createProblemFromIncident = (incidentId: string) => {
    if (!canManageWorkflow) return null;
    const incident = majorIncidents.find((item) => item.id === incidentId);
    if (!incident) return null;
    const existing = problems.find((item) => item.incidentIds.includes(incidentId));
    if (existing) return existing.id;
    const id = `PRB-${new Date().getFullYear()}-${String(problems.length + 1).padStart(4, '0')}`;
    saveProblem({
      id,
      title: `Causa raíz: ${incident.title}`,
      description: `Investigación originada desde el incidente principal ${incident.id}.`,
      category: incident.signature,
      group: incident.group,
      location: incident.location,
      status: 'Investigando',
      rootCause: '',
      workaround: 'Coordinar la atención de los tickets desde el incidente principal.',
      correctiveAction: '',
      ticketIds: incident.ticketIds,
      incidentIds: [incident.id],
      owner: currentUser.name,
    });
    setMajorIncidents((rows) => rows.map((item) => item.id === incidentId ? { ...item, problemId: id } : item));
    return id;
  };

  const addTicketMessage: OperationsContextType['addTicketMessage'] = (ticketId, text, type, internal = false, files = []) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || !text.trim() || !canWorkTicket(ticket)) return;
    if (ticket.approval?.status === 'pending' && !internal) return;
    const message: TicketMessage = {
      id: uid('MSG'),
      author: currentUser.name,
      email: currentUser.email,
      text: text.trim(),
      timestamp: new Date().toISOString(),
      type,
      internal,
      files: files.map((file) => ({ id: uid('ATT'), name: file.name, size: `${Math.ceil(file.size / 1024)} KB`, type: file.type || 'application/octet-stream', url: URL.createObjectURL(file) })),
      readBy: [currentUser.id],
    };
    if (type === 'solution' && currentUser.role === 'Técnico') {
      updateTicket(ticketId, {
        messages: [...(ticket.messages || []), message],
        solutionApplied: text.trim(),
        status: 'Resuelto',
        slaStatus: 'Pausado',
        approval: {
          required: true,
          status: 'pending',
          kind: 'solution',
          approverName: 'Supervisor o Administrador',
          approverEmail: '',
          requestedBy: currentUser.name,
          requestedAt: new Date().toISOString(),
        },
      }, `Solución propuesta por ${currentUser.name}; pendiente de aprobación de supervisor o administrador`);
      return;
    }
    const status = type === 'solution' ? 'Resuelto' : type === 'provider' ? 'En Espera' : ticket.status;
    updateTicket(ticketId, { messages: [...(ticket.messages || []), message], solutionApplied: type === 'solution' ? text.trim() : ticket.solutionApplied, status }, internal ? 'Nota interna agregada' : 'Respuesta agregada');
  };

  const submitSolutionForApproval = (ticketId: string, solution: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || currentUser.role !== 'Técnico' || ticket.assignedTechnicianName !== currentUser.name || ticket.approval?.status === 'pending' || !solution.trim()) return;
    updateTicket(ticketId, {
      solutionApplied: solution.trim(),
      status: 'Resuelto',
      slaStatus: 'Pausado',
      approval: {
        required: true,
        status: 'pending',
        kind: 'solution',
        approverName: 'Supervisor o Administrador',
        approverEmail: '',
        requestedBy: currentUser.name,
        requestedAt: new Date().toISOString(),
      },
    }, `Solución propuesta por ${currentUser.name}; pendiente de aprobación de supervisor o administrador`);
  };

  const requestApproval = (ticketId: string, approverName: string, approverEmail = '', reason = '') => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || !canManageWorkflow || ticket.approval?.status === 'pending' || !approverName.trim()) return;
    updateTicket(ticketId, {
      status: 'Esperando aprobación',
      slaStatus: 'Pausado',
      approval: { required: true, status: 'pending', kind: 'authorization', approverName, approverEmail, requestedBy: currentUser.name, requestedAt: new Date().toISOString() },
    }, `Aprobación solicitada a ${approverName}${reason ? `. Motivo: ${reason}` : ''}`);
  };

  const decideApproval = (ticketId: string, approved: boolean) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket?.approval) return;
    if (!canDecideApproval(ticket)) return;
    const solutionReview = ticket.approval.kind === 'solution';
    updateTicket(ticketId, {
      status: solutionReview ? (approved ? 'Cerrado' : 'En Proceso') : (approved ? 'En Proceso' : 'En Espera'),
      slaStatus: solutionReview ? (approved ? 'Cumplido' : 'Dentro') : (approved ? 'Dentro' : 'Pausado'),
      ...(solutionReview && !approved ? { resolvedAt: null, closedAt: null } : {}),
      approval: {
        ...ticket.approval,
        status: approved ? 'approved' : 'rejected',
        approvedBy: currentUser.name,
        approvedAt: new Date().toISOString(),
      },
    }, solutionReview
      ? approved ? `Solución aprobada por ${currentUser.name}; ticket cerrado` : `Solución devuelta por ${currentUser.name}; ticket reabierto para corrección`
      : approved ? 'Aprobación recibida' : 'Aprobación rechazada');
  };

  const closeDayForFollowUp = (ticketId: string, reason: string, nextDate: string, note: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || !canManageWorkflow || ticket.approval?.status === 'pending' || !reason.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    updateTicket(ticketId, {
      status: 'Seguimiento',
      tracking: true,
      followUp: {
        reason,
        nextDate,
        note,
        closedBy: currentUser.name,
        closedAt: new Date().toISOString(),
        definitive: false,
      },
    }, `Cierre de jornada: ${reason}. Próximo seguimiento ${nextDate}`);
  };

  const reopenFollowUp = (ticketId: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || !canManageWorkflow || ticket.approval?.status === 'pending') return;
    updateTicket(ticketId, { status: 'En Proceso', tracking: false }, 'Ticket reanudado desde seguimiento');
  };

  const finalizeFollowUp = (ticketId: string, solution: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || !canApprove || ticket.approval?.status === 'pending' || !solution.trim()) return;
    updateTicket(ticketId, {
      status: 'Resuelto',
      tracking: false,
      solutionApplied: solution,
      followUp: ticket?.followUp ? { ...ticket.followUp, definitive: true } : undefined,
    }, 'Solución definitiva registrada');
  };

  const applyControlledAction: OperationsContextType['applyControlledAction'] = (ticketId, action, target, reason) => {
    if (!reason.trim()) return;
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || !canManageWorkflow || ticket.approval?.status === 'pending') return;
    if (action === 'waitUser') updateTicket(ticketId, { status: 'En Espera', slaStatus: 'Pausado' }, `En espera por usuario. Motivo: ${reason}`);
    if (action === 'resume') updateTicket(ticketId, { status: 'En Proceso', slaStatus: 'Dentro' }, `Atención reanudada. Motivo: ${reason}`);
    if (action === 'priorityHigh') updateTicket(ticketId, { priority: 'Alta' }, `Prioridad elevada. Motivo: ${reason}`);
    if (action === 'changePriority' && ['Baja', 'Media', 'Alta', 'Crítica'].includes(target)) {
      updateTicket(ticketId, { priority: target as Ticket['priority'] }, `Prioridad cambiada de ${ticket.priority} a ${target}. Motivo: ${reason}`);
    }
    if (action === 'reassignGroup' && target) updateTicket(ticketId, { assignedGroup: target }, `Reasignado a ${target}. Motivo: ${reason}`);
    if (action === 'requestApproval' && target) requestApproval(ticketId, target, '', reason);
    if (action === 'linkIncident' && target) {
      updateTicket(ticketId, { parentIncidentId: target }, `Vinculado a ${target}. Motivo: ${reason}`);
      setMajorIncidents((rows) => rows.map((item) => item.id === target && !item.ticketIds.includes(ticketId)
        ? { ...item, ticketIds: [...item.ticketIds, ticketId] }
        : item));
    }
  };

  return (
    <OperationsContext.Provider value={{
      rules,
      problems,
      majorIncidents,
      groups,
      visibleTickets,
      canApprove,
      canDecideApproval,
      isAdmin,
      evaluateRules,
      saveRule,
      toggleRule,
      saveProblem,
      updateProblem,
      createProblemFromTicket,
      incidentCandidates,
      createMajorIncident,
      createProblemFromIncident,
      addTicketMessage,
      submitSolutionForApproval,
      requestApproval,
      decideApproval,
      closeDayForFollowUp,
      reopenFollowUp,
      finalizeFollowUp,
      applyControlledAction,
    }}>
      {children}
    </OperationsContext.Provider>
  );
};

export function useOperations() {
  const context = useContext(OperationsContext);
  if (!context) throw new Error('useOperations debe utilizarse dentro de OperationsProvider');
  return context;
}

export function getTicketGroup(ticket: Ticket) {
  return ticketGroup(ticket);
}

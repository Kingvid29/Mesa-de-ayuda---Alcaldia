import React, { createContext, useCallback, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { isDefinitivelyResolved, prepareTicketUpdate } from '../lib/ticketPolicy';
import { dashboardStats, localDay } from '../lib/metrics';
import { persistValue, readStoredValue } from '../lib/storage';
import { loadRegistryDataset } from '../lib/registry';
import {
  Ticket,
  ExternalVisit,
  Technician,
  LocationItem,
  ServiceItem,
  KnowledgeArticle,
  EmailMessage,
  AuditLog,
  NotificationItem,
  User,
  DashboardStats,
  UnresolvedReason,
  TicketStatus,
  Priority,
  EmployeeRecord,
  AssetRecord
} from '../types';
import {
  INITIAL_TICKETS,
  INITIAL_EXTERNAL_VISITS,
  INITIAL_TECHNICIANS,
  INITIAL_LOCATIONS,
  INITIAL_SERVICES,
  INITIAL_KNOWLEDGE_ARTICLES,
  INITIAL_EMAILS,
  INITIAL_AUDIT_LOGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_USERS
} from '../data/initialData';

export type ActiveTab = 
  | 'dashboard' 
  | 'attention'
  | 'tickets' 
  | 'personal'
  | 'visits' 
  | 'email' 
  | 'ai-engine'
  | 'followup'
  | 'approvals'
  | 'problems'
  | 'incidents'
  | 'catalog'
  | 'registry'
  | 'locations' 
  | 'knowledge' 
  | 'rules'
  | 'reports'
  | 'portal'
  | 'analytics' 
  | 'admin'
  | 'audit';

export interface TicketFilter {
  status?: string;
  priority?: string;
  technicianId?: string;
  search?: string;
  requiresVisit?: boolean;
  category?: string;
  locationId?: string;
}

interface HelpDeskContextType {
  tickets: Ticket[];
  externalVisits: ExternalVisit[];
  technicians: Technician[];
  locations: LocationItem[];
  services: ServiceItem[];
  articles: KnowledgeArticle[];
  emails: EmailMessage[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  employees: EmployeeRecord[];
  assets: AssetRecord[];
  registryStatus: 'idle' | 'loading' | 'ready' | 'error';
  registryError: string | null;
  loadRegistry: () => Promise<void>;
  currentUser: User;
  setCurrentUser: (user: User) => void;
  users: User[];
  stats: DashboardStats;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  ticketFilter: TicketFilter;
  setTicketFilter: React.Dispatch<React.SetStateAction<TicketFilter>>;
  selectedTicketId: string | null;
  setSelectedTicketId: (id: string | null) => void;
  selectedVisitId: string | null;
  setSelectedVisitId: (id: string | null) => void;
  isAIAssistantOpen: boolean;
  setIsAIAssistantOpen: (open: boolean) => void;
  isGlobalSearchOpen: boolean;
  setIsGlobalSearchOpen: (open: boolean) => void;
  isNewTicketOpen: boolean;
  setIsNewTicketOpen: (open: boolean) => void;
  
  // Actions
  addTicket: (data: Partial<Ticket>) => Ticket;
  updateTicket: (id: string, updates: Partial<Ticket>, note?: string) => boolean;
  assignTechnician: (ticketId: string, technicianId: string) => void;
  confirmExternalVisit: (ticketId: string, data?: Partial<ExternalVisit>) => ExternalVisit | null;
  discardExternalVisitSuggestion: (ticketId: string) => void;
  updateExternalVisit: (id: string, updates: Partial<ExternalVisit>) => void;
  registerUnresolvedVisit: (id: string, reason: UnresolvedReason, details: string, rescheduleDate?: string) => void;
  scheduleVisit: (ticketId: string, scheduledDate: string, scheduledTime: string, technicianId: string, equipment?: string[]) => ExternalVisit | null;
  syncOutlookEmails: () => Promise<{ newCount: number }>;
  convertEmailToTicket: (emailId: string, technicianId?: string) => Ticket;
  addValidationToTicket: (ticketId: string, validation: string) => void;
  addTicketHistory: (ticketId: string, action: string, prev?: string, next?: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addAuditEntry: (action: string, entity: string, entityId: string, prev?: string, next?: string) => void;
  
  // Service management (Admin)
  saveService: (service: ServiceItem) => void;
  deleteService: (id: string) => void;
  toggleServiceStatus: (id: string) => void;
  saveArticle: (article: KnowledgeArticle) => void;
  
  // Location management (Admin)
  saveLocation: (location: LocationItem) => void;
  
  // User management (Admin)
  saveUser: (user: User) => void;
}

const STORAGE_PREFIX = 'helpdesk_v1_';

function readStorage<T>(key: string, fallback: T): T {
  return readStoredValue(key, fallback);
}

const HelpDeskContext = createContext<HelpDeskContextType | undefined>(undefined);

export const HelpDeskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Local storage loaded state with fallbacks
  const [tickets, setTickets] = useState<Ticket[]>(() => readStorage(`${STORAGE_PREFIX}tickets`, INITIAL_TICKETS));
  const [externalVisits, setExternalVisits] = useState<ExternalVisit[]>(() => readStorage(`${STORAGE_PREFIX}visits`, INITIAL_EXTERNAL_VISITS));
  const [technicians, setTechnicians] = useState<Technician[]>(() => readStorage(`${STORAGE_PREFIX}technicians`, INITIAL_TECHNICIANS));
  const [locations, setLocations] = useState<LocationItem[]>(() => readStorage(`${STORAGE_PREFIX}locations`, INITIAL_LOCATIONS));
  const [services, setServices] = useState<ServiceItem[]>(() => readStorage(`${STORAGE_PREFIX}services`, INITIAL_SERVICES));
  const [articles, setArticles] = useState<KnowledgeArticle[]>(() => readStorage(`${STORAGE_PREFIX}articles`, INITIAL_KNOWLEDGE_ARTICLES));
  const [emails, setEmails] = useState<EmailMessage[]>(() => readStorage(`${STORAGE_PREFIX}emails`, INITIAL_EMAILS));
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => readStorage(`${STORAGE_PREFIX}audit`, INITIAL_AUDIT_LOGS));
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => readStorage(`${STORAGE_PREFIX}notifs`, INITIAL_NOTIFICATIONS));
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [registryStatus, setRegistryStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [registryError, setRegistryError] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>(() => {
    const stored = readStorage<User[]>(`${STORAGE_PREFIX}users`, INITIAL_USERS);
    return [...stored, ...INITIAL_USERS.filter((seed) => !stored.some((user) => user.id === seed.id || user.email.toLowerCase() === seed.email.toLowerCase()))];
  });

  // Default active user is Supervisor David Ramos
  const [currentUser, setCurrentUser] = useState<User>(() => users[0]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>({});
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [isNewTicketOpen, setIsNewTicketOpen] = useState(false);
  const ticketSequence = useRef(tickets.reduce((max, ticket) => Math.max(max, ticket.ticketNumber), 1040));
  const visitSequence = useRef(externalVisits.reduce((max, visit) => Math.max(max, Number(visit.id.replace('ST-', '')) || 0), 200));
  const convertedEmails = useRef(new Map<string, Ticket>());

  const loadRegistry = useCallback(async () => {
    if (registryStatus === 'ready' || registryStatus === 'loading') return;
    setRegistryStatus('loading');
    setRegistryError(null);
    try {
      const dataset = await loadRegistryDataset();
      setEmployees(dataset.employees);
      setAssets(dataset.assets);
      setRegistryStatus('ready');
    } catch (error) {
      setRegistryStatus('error');
      setRegistryError(error instanceof Error ? error.message : 'No se pudo cargar el directorio institucional.');
    }
  }, [registryStatus]);

  // Sync to localStorage
  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}tickets`, tickets);
  }, [tickets]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}visits`, externalVisits);
  }, [externalVisits]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}technicians`, technicians);
  }, [technicians]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}locations`, locations);
  }, [locations]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}services`, services);
  }, [services]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}articles`, articles);
  }, [articles]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}emails`, emails);
  }, [emails]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}audit`, auditLogs);
  }, [auditLogs]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}notifs`, notifications);
  }, [notifications]);

  useEffect(() => {
    persistValue(`${STORAGE_PREFIX}users`, users);
  }, [users]);

  // Keyboard shortcut Ctrl+K or ⌘+K for global search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (currentUser.role !== 'Usuario' && (e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      }
    };
    if (currentUser.role === 'Usuario') setIsGlobalSearchOpen(false);
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentUser.role]);

  const addAuditEntry = (action: string, entity: string, entityId: string, prev?: string, next?: string) => {
    const entry: AuditLog = {
      id: `AUD-${crypto.randomUUID()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      user: currentUser.name,
      role: currentUser.role,
      action,
      targetEntity: entity,
      entityId,
      previousValue: prev,
      newValue: next,
      ipAddress: 'No capturada (demostración local)',
    };
    setAuditLogs((prevLogs) => [entry, ...prevLogs]);
  };

  // Compute live dashboard stats
  const stats: DashboardStats = useMemo(() => {
    return dashboardStats(tickets, externalVisits);
  }, [tickets, externalVisits]);

  const addTicketHistory = (ticketId: string, action: string, prev?: string, next?: string) => {
    const entry = {
      id: `h-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
      user: currentUser.name,
      action,
      previousValue: prev,
      newValue: next,
    };
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, history: [entry, ...t.history] } : t))
    );
  };

  const addTicket = (data: Partial<Ticket>): Ticket => {
    const ticketNumber = ++ticketSequence.current;
    const id = `TK-${ticketNumber}`;
    const now = new Date().toISOString();
    // Respect the service's configured target; retain the existing 4h fallback.
    const service = services.find(item => item.active && item.name === data.service);
    const slaHours = Number.isFinite(service?.slaHours) && service!.slaHours! > 0 ? service!.slaHours! : 4;

    const newTicket: Ticket = {
      id,
      ticketNumber,
      subject: data.subject || 'Sin Asunto',
      initialRequirement: data.initialRequirement || '',
      validationsPerformed: data.validationsPerformed || [],
      diagnosis: data.diagnosis || '',
      solutionApplied: data.solutionApplied || '',
      applicantName: data.applicantName || currentUser.name,
      applicantEmail: data.applicantEmail ?? currentUser.email,
      affectedCollaborator: data.affectedCollaborator || data.applicantName || currentUser.name,
      extension: data.extension || '',
      phone: data.phone || '',
      locationId: data.locationId || '',
      locationName: data.locationName || 'Ubicación por confirmar',
      address: data.address || '',
      department: data.department || 'Administración',
      category: data.category || 'General',
      subcategory: data.subcategory || 'General',
      service: data.service || 'Soporte General',
      priority: data.priority || 'Media',
      status: data.status || 'Nuevo',
      assignedTechnicianId: data.assignedTechnicianId || null,
      assignedTechnicianName: data.assignedTechnicianName || null,
      createdById: currentUser.id,
      createdByName: currentUser.name,
      assignedById: data.assignedTechnicianId ? currentUser.id : data.assignedById,
      assignedByName: data.assignedTechnicianId ? currentUser.name : data.assignedByName,
      requiresExternalVisit: !!data.requiresExternalVisit,
      possibleExternalVisit: !!data.possibleExternalVisit,
      aiVisitReason: data.aiVisitReason || null,
      externalVisitStatus: data.requiresExternalVisit ? 'Confirmada' : data.possibleExternalVisit ? 'Sugerida por IA' : 'No requerida',
      externalVisitId: null,
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
      closedAt: null,
      dueDate: new Date(Date.now() + slaHours * 3600 * 1000).toISOString(),
      attachments: data.attachments || [],
      history: [
        {
          id: `h-${Date.now()}`,
          timestamp: now.replace('T', ' ').slice(0, 16),
          user: currentUser.name,
          action: 'Ticket creado en el sistema',
        },
      ],
      source: data.source || 'Manual',
      conversationThreadId: data.conversationThreadId,
      sourceChannel: data.sourceChannel || 'Portal',
      ticketType: data.ticketType || 'Incidente',
      assignedGroup: data.assignedGroup,
      asset: data.asset || '',
      requesterEmployeeId: data.requesterEmployeeId,
      requesterIdNumber: data.requesterIdNumber,
      assetId: data.assetId,
      assetLocation: data.assetLocation,
      assetSnapshot: data.assetSnapshot,
      slaStatus: data.slaStatus || 'Dentro',
      participants: data.participants || [
        { name: data.applicantName || currentUser.name, email: data.applicantEmail ?? currentUser.email, type: 'from' },
      ],
      messages: data.messages || [],
      approval: data.approval,
      parentIncidentId: data.parentIncidentId,
      problemId: data.problemId,
      tracking: data.tracking || false,
      followUp: data.followUp,
      aiConfidence: data.aiConfidence,
      aiSuggestedTechnicianId: data.aiSuggestedTechnicianId,
      aiDuplicateTicketIds: data.aiDuplicateTicketIds || [],
      aiSuggestedSolution: data.aiSuggestedSolution,
      aiDraftReply: data.aiDraftReply,
      aiMissingFields: data.aiMissingFields || [],
    };

    setTickets((prev) => [newTicket, ...prev]);
    addAuditEntry('Creación de Ticket', 'tickets', id, undefined, newTicket.subject);

    // If marked as possible external visit, push notification
    if (newTicket.possibleExternalVisit) {
      const notif: NotificationItem = {
        id: `NOTIF-${Date.now()}`,
        title: 'Posible salida técnica detectada',
        message: `El ticket ${id} ("${newTicket.subject.slice(0, 40)}...") fue marcado como posible salida física.`,
        type: 'ai_alert',
        ticketId: id,
        read: false,
        createdAt: now,
      };
      setNotifications((prev) => [notif, ...prev]);
    }

    return newTicket;
  };

  const updateTicket = (id: string, updates: Partial<Ticket>, note?: string) => {
    const existing = tickets.find((ticket) => ticket.id === id);
    if (!existing) return false;
    const safeUpdates = prepareTicketUpdate(existing, updates, currentUser);
    if (!safeUpdates) return false;
    const now = new Date().toISOString();
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const isResolving = safeUpdates.status === 'Resuelto' && t.status !== 'Resuelto';
          const isClosing = safeUpdates.status === 'Cerrado' && t.status !== 'Cerrado';
          const eventKind = safeUpdates.followUp?.closedAt && safeUpdates.followUp.closedAt !== t.followUp?.closedAt ? 'followup'
            : safeUpdates.approval?.kind === 'solution' && safeUpdates.approval.status === 'pending' && t.approval?.status !== 'pending' ? 'solution_proposed'
            : (isResolving || isClosing) && isDefinitivelyResolved({ ...t, ...safeUpdates }) ? 'definitive' : null;
          
          let historyEntry = null;
          if (note || (safeUpdates.status !== undefined && safeUpdates.status !== t.status)) {
            historyEntry = {
              id: `h-${Date.now()}`,
              timestamp: now.replace('T', ' ').slice(0, 16),
              user: currentUser.name,
              action: note || `Estado actualizado a ${safeUpdates.status}`,
              previousValue: t.status,
              newValue: safeUpdates.status || t.status,
            };
          }

          const updated: Ticket = {
            ...t,
            ...safeUpdates,
            operationalEvents: eventKind ? [...(t.operationalEvents || []), { id: crypto.randomUUID(), at: now, actor: currentUser.name, kind: eventKind }] : t.operationalEvents,
            updatedAt: now,
            resolvedAt: (isResolving || isClosing) && isDefinitivelyResolved({ ...t, ...safeUpdates }) ? now : safeUpdates.status && !isDefinitivelyResolved({ ...t, ...safeUpdates }) ? null : t.resolvedAt,
            closedAt: isClosing ? now : safeUpdates.status && safeUpdates.status !== 'Cerrado' ? null : t.closedAt,
            history: historyEntry ? [historyEntry, ...t.history] : t.history,
          };
          return updated;
        }
        return t;
      })
    );
    addAuditEntry('Actualización de Ticket', 'tickets', id, undefined, note || 'Modificación general');
    return true;
  };

  const assignTechnician = (ticketId: string, technicianId: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || ticket.approval?.status === 'pending' || !['Administrador', 'Supervisor', 'Mesa de Ayuda'].includes(currentUser.role)) return;
    const tech = technicians.find((t) => t.id === technicianId);
    if (!tech || ticket.assignedTechnicianId === technicianId || isDefinitivelyResolved(ticket)) return;

    setTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          const now = new Date().toISOString();
          const prevTech = t.assignedTechnicianName || 'Sin asignar';
          const historyEntry = {
            id: `h-${Date.now()}`,
            timestamp: now.replace('T', ' ').slice(0, 16),
            user: currentUser.name,
            action: `Técnico asignado: ${tech.name}`,
            previousValue: prevTech,
            newValue: tech.name,
          };
          return {
            ...t,
            assignedTechnicianId: tech.id,
            assignedTechnicianName: tech.name,
            assignedById: currentUser.id,
            assignedByName: currentUser.name,
            status: t.status === 'Nuevo' ? 'Asignado' : t.status,
            updatedAt: now,
            history: [historyEntry, ...t.history],
          };
        }
        return t;
      })
    );

    addAuditEntry('Asignación de Técnico', 'tickets', ticketId, undefined, tech.name);

    // Push notification
    const notif: NotificationItem = {
      id: `NOTIF-${Date.now()}`,
      title: 'Ticket Asignado',
      message: `El ticket ${ticketId} fue asignado a ${tech.name}.`,
      type: 'ticket_assigned',
      ticketId,
      read: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [notif, ...prev]);
  };

  const confirmExternalVisit = (ticketId: string, data?: Partial<ExternalVisit>): ExternalVisit | null => {
    const ticket = tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('Ticket no encontrado');
    if (ticket.approval?.status === 'pending' || !['Administrador', 'Supervisor', 'Mesa de Ayuda'].includes(currentUser.role)) return null;

    if (isDefinitivelyResolved(ticket)) return null;
    const activeVisit = externalVisits.find(visit => visit.ticketId === ticketId && !['Resuelta', 'No resuelta', 'Cancelada'].includes(visit.status));
    if (activeVisit) return activeVisit;
    const visitId = `ST-${++visitSequence.current}`;
    const now = new Date().toISOString();

    const newVisit: ExternalVisit = {
      id: visitId,
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      requestDate: now,
      requestedBy: currentUser.name,
      applicantName: ticket.applicantName,
      affectedCollaborator: ticket.affectedCollaborator,
      assignedTechnicianId: data?.assignedTechnicianId || ticket.assignedTechnicianId || '',
      assignedTechnicianName: data?.assignedTechnicianName || ticket.assignedTechnicianName || 'Sin asignar',
      locationId: ticket.locationId,
      locationName: ticket.locationName,
      address: ticket.address,
      department: ticket.department,
      reason: data?.reason || ticket.aiVisitReason || ticket.subject,
      priority: ticket.priority,
      status: 'Programada',
      scheduledDate: data?.scheduledDate || new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10),
      scheduledTime: data?.scheduledTime || '10:00',
      departureTime: null,
      arrivalTime: null,
      completionTime: null,
      observations: data?.observations || 'Salida confirmada por Mesa de Ayuda. Requiere validación de equipos antes de salir.',
      evidences: [],
      requiredEquipment: data?.requiredEquipment || ['Kit de herramientas básico', 'Tester de red', 'Laptop de diagnóstico'],
      visitResult: null,
    };

    setExternalVisits((prev) => [newVisit, ...prev]);

    // Update ticket state
    updateTicket(
      ticketId,
      {
        requiresExternalVisit: true,
        possibleExternalVisit: false,
        externalVisitStatus: 'Confirmada',
        externalVisitId: visitId,
        status: ticket.status === 'Nuevo' ? 'Asignado' : ticket.status,
      },
      `Salida técnica ${visitId} confirmada y programada para el ${newVisit.scheduledDate} a las ${newVisit.scheduledTime}`
    );

    addAuditEntry('Salida Técnica Confirmada', 'external_visits', visitId, undefined, `Ticket ${ticket.id}`);

    // Notification
    const notif: NotificationItem = {
      id: `NOTIF-${Date.now()}`,
      title: 'Nueva Salida Técnica Programada',
      message: `Se programó la visita ${visitId} en ${ticket.locationName} para ${newVisit.assignedTechnicianName}.`,
      type: 'visit_scheduled',
      ticketId,
      visitId,
      read: false,
      createdAt: now,
    };
    setNotifications((prev) => [notif, ...prev]);

    return newVisit;
  };

  const discardExternalVisitSuggestion = (ticketId: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || ticket.approval?.status === 'pending' || !['Administrador', 'Supervisor', 'Mesa de Ayuda'].includes(currentUser.role)) return;
    updateTicket(
      ticketId,
      {
        possibleExternalVisit: false,
        requiresExternalVisit: false,
        externalVisitStatus: 'Descartada',
      },
      'Sugerencia de salida técnica descartada por el operador. Se gestionará remotamente.'
    );
    addAuditEntry('Descartó Salida Técnica', 'tickets', ticketId, 'Sugerida por IA', 'Descartada');
  };

  const updateExternalVisit = (id: string, updates: Partial<ExternalVisit>) => {
    const existingVisit = externalVisits.find((visit) => visit.id === id);
    const linkedTicket = existingVisit ? tickets.find((ticket) => ticket.id === existingVisit.ticketId) : undefined;
    if (!existingVisit || currentUser.role === 'Usuario' || linkedTicket?.approval?.status === 'pending') return;
    if (currentUser.role === 'Técnico' && existingVisit.assignedTechnicianName !== currentUser.name) return;
    if (!linkedTicket || isDefinitivelyResolved(linkedTicket)) return;
    // Visits have a separate lifecycle; this does not grant ticket reassignment rights.
    updates = { ...updates };
    delete updates.id; delete updates.ticketId; delete updates.ticketNumber;
    if (currentUser.role === 'Técnico') {
      const allowed = new Set(['status', 'departureTime', 'arrivalTime', 'completionTime', 'observations', 'evidences', 'visitResult']);
      for (const key of Object.keys(updates) as (keyof ExternalVisit)[]) if (!allowed.has(key)) delete updates[key];
      const transitions: Record<string, string[]> = {
        Programada: ['En camino'], 'Técnico asignado': ['En camino'], Pendiente: ['En camino'], Reprogramada: ['En camino'],
        'En camino': ['En sitio'], 'En sitio': ['En atención', 'Resuelta'], 'En atención': ['Resuelta'],
      };
      if (updates.status && !(transitions[existingVisit.status] || []).includes(updates.status)) return;
    }
    setExternalVisits((prev) =>
      prev.map((v) => {
        if (v.id === id) {
          const updated = { ...v, ...updates };
          return updated;
        }
        return v;
      })
    );

    // If visit marked as Resuelta, prompt resolving ticket
    if (updates.status === 'Resuelta') {
      const visit = externalVisits.find((v) => v.id === id);
      if (visit) {
        updateTicket(
          visit.ticketId,
          currentUser.role === 'Técnico' ? {
            status: 'Resuelto',
            slaStatus: 'Pausado',
            solutionApplied: updates.observations || 'Falla resuelta durante la visita técnica en sitio.',
            approval: {
              required: true,
              status: 'pending',
              kind: 'solution',
              approverName: 'Supervisor o Administrador',
              approverEmail: '',
              requestedBy: currentUser.name,
              requestedAt: new Date().toISOString(),
            },
          } : {
            status: 'Resuelto',
            solutionApplied: updates.observations || 'Falla resuelta durante la visita técnica en sitio.',
          },
          currentUser.role === 'Técnico'
            ? `Solución en sitio propuesta por ${currentUser.name}; pendiente de aprobación de supervisor o administrador`
            : `Salida técnica ${id} culminada con éxito: Resuelta en sitio.`
        );
      }
    }

    addAuditEntry('Actualización de Salida Técnica', 'external_visits', id, undefined, updates.status || 'Modificación');
  };

  const registerUnresolvedVisit = (
    id: string,
    reason: UnresolvedReason,
    details: string,
    rescheduleDate?: string
  ) => {
    const targetVisit = externalVisits.find(visit => visit.id === id);
    const targetTicket = tickets.find(ticket => ticket.id === targetVisit?.ticketId);
    if (!targetVisit || !targetTicket || !details.trim() || currentUser.role === 'Usuario' || targetTicket.approval?.status === 'pending' || isDefinitivelyResolved(targetTicket)) return;
    if (currentUser.role === 'Técnico' && targetVisit.assignedTechnicianName !== currentUser.name) return;
    const now = new Date().toISOString();
    setExternalVisits((prev) =>
      prev.map((v) => {
        if (v.id === id) {
          return {
            ...v,
            status: 'No resuelta',
            completionTime: new Date().toLocaleTimeString('es-PA', { hour: '2-digit', minute: '2-digit', hour12: false }),
            observations: `${v.observations}\n[Visita No Resuelta]: ${reason} - ${details}`,
            visitResult: {
              resolved: false,
              summary: `No se pudo solucionar en sitio: ${reason}.`,
              unresolvedReason: reason,
              unresolvedDetails: details,
              requiresFollowUp: true,
              rescheduledToDate: rescheduleDate,
            },
          };
        }
        return v;
      })
    );

    // Record work and the next follow-up without letting a technician edit status/priority.
    const nextDate = rescheduleDate && /^\d{4}-\d{2}-\d{2}$/.test(rescheduleDate) ? rescheduleDate : localDay(new Date(Date.now() + 86400000));
    setTickets(rows => rows.map(ticket => ticket.id !== targetTicket.id ? ticket : {
      ...ticket, tracking: true, updatedAt: now,
      operationalEvents: [...(ticket.operationalEvents || []), { id: crypto.randomUUID(), at: now, actor: currentUser.name, kind: 'followup' }],
      followUp: { reason, nextDate, note: details.trim(), closedBy: currentUser.name, closedAt: now, definitive: false },
      history: [{ id: crypto.randomUUID(), timestamp: now, user: currentUser.name, action: `Salida ${id}: atención registrada; seguimiento ${nextDate}. ${reason}`, note: details.trim() }, ...ticket.history],
    }));

    addAuditEntry('Salida No Resuelta Registrada', 'external_visits', id, undefined, `Motivo: ${reason}`);

    // Push notification
    const notif: NotificationItem = {
      id: `NOTIF-${Date.now()}`,
      title: 'Salida Técnica No Resuelta',
      message: `La visita ${id} no se pudo resolver (${reason}). Requiere seguimiento.`,
      type: 'visit_changed',
      visitId: id,
      read: false,
      createdAt: now,
    };
    setNotifications((prev) => [notif, ...prev]);
  };

  const scheduleVisit = (
    ticketId: string,
    scheduledDate: string,
    scheduledTime: string,
    technicianId: string,
    equipment?: string[]
  ): ExternalVisit | null => {
    const tech = technicians.find((t) => t.id === technicianId);
    return confirmExternalVisit(ticketId, {
      scheduledDate,
      scheduledTime,
      assignedTechnicianId: technicianId,
      assignedTechnicianName: tech ? tech.name : 'Sin asignar',
      requiredEquipment: equipment,
    });
  };

  const addValidationToTicket = (ticketId: string, validation: string) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket || ticket.approval?.status === 'pending' || currentUser.role === 'Usuario') return;
    if (currentUser.role === 'Técnico' && ticket.assignedTechnicianName !== currentUser.name) return;
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          return {
            ...t,
            validationsPerformed: [...t.validationsPerformed, validation],
            updatedAt: new Date().toISOString(),
          };
        }
        return t;
      })
    );
    addTicketHistory(ticketId, `Validación agregada: "${validation}"`);
  };

  const syncOutlookEmails = async (): Promise<{ newCount: number }> => {
    // Simulate real Microsoft Graph API webhook polling
    const now = new Date().toISOString();
    const newSimulatedEmail: EmailMessage = {
      id: `EML-${crypto.randomUUID()}`,
      conversationId: `conv-m365-sim-${Date.now()}`,
      fromName: 'Carlos Santamaría',
      fromEmail: 'carlos.santamaria@empresa.com',
      subject: 'Problema con conexión a internet y punto de red dañado en Sala de Reuniones 2',
      body: `Estimados,\n\nEn la sala de reuniones 2 del Piso 14 (Torre Empresarial), el conector de red RJ45 en la pared tiene la pestaña rota y el cable se sale solo. Cuando intentamos proyectar en Teams se cae la llamada.\n\nFavor enviar a alguien con ponchadora y nuevo conector.\n\nExtensión 5022.\nGracias.`,
      receivedAt: now,
      processed: false,
      hasAttachments: false,
      aiAnalysis: {
        isSupportRequest: true,
        confidence: 0.97,
        probableCategory: 'Infraestructura',
        probableService: 'Cableado Estructurado y Red Física',
        estimatedPriority: 'Alta',
        extractedApplicant: 'Carlos Santamaría',
        extractedCollaborator: 'Participantes de Reuniones Piso 14',
        extractedExtension: '5022',
        extractedLocation: 'Sede Central - Torre Empresarial',
        extractedDepartment: 'Operaciones',
        requiresExternalVisit: true,
        aiVisitReason: 'Conector de red RJ45 roto en pared de sala de reuniones. Requiere recrimpado físico y prueba con tester en sitio.',
      },
    };

    setEmails((prev) => [newSimulatedEmail, ...prev]);

    const notif: NotificationItem = {
      id: `NOTIF-${Date.now()}`,
      title: 'Nuevo correo de soporte M365',
      message: `De: Carlos Santamaría - "${newSimulatedEmail.subject.slice(0, 45)}..."`,
      type: 'user_reply',
      read: false,
      createdAt: now,
    };
    setNotifications((prev) => [notif, ...prev]);

    addAuditEntry('Sincronización Graph API', 'email_messages', newSimulatedEmail.id, undefined, 'Correo entrante recibido');

    return { newCount: 1 };
  };

  const convertEmailToTicket = (emailId: string, technicianId?: string): Ticket => {
    const email = emails.find((e) => e.id === emailId);
    if (!email) throw new Error('Email no encontrado');
    if (currentUser.role === 'Usuario') throw new Error('No tienes permiso para convertir correos.');
    const previous = convertedEmails.current.get(emailId) || tickets.find(ticket => ticket.id === email.matchedTicketId || ticket.conversationThreadId === email.conversationId);
    if (previous) return previous;

    const analysis = email.aiAnalysis;
    const suggestedTechnician = technicianId ? technicians.find((technician) => technician.id === technicianId) : undefined;
    const detectedLocation = locations.find((location) => location.name === analysis?.extractedLocation);
    const ticket = addTicket({
      subject: email.subject,
      initialRequirement: email.body,
      applicantName: analysis?.extractedApplicant || email.fromName,
      applicantEmail: email.fromEmail,
      affectedCollaborator: analysis?.extractedCollaborator || email.fromName,
      extension: analysis?.extractedExtension || '5000',
      locationId: detectedLocation?.id || '',
      locationName: analysis?.extractedLocation || 'Ubicación por confirmar',
      address: detectedLocation?.address || '',
      department: analysis?.extractedDepartment || 'General',
      category: analysis?.probableCategory || 'General',
      service: analysis?.probableService || 'Soporte General',
      priority: analysis?.estimatedPriority || 'Media',
      assignedTechnicianId: suggestedTechnician?.id,
      assignedTechnicianName: suggestedTechnician?.name,
      status: suggestedTechnician ? 'Asignado' : 'Nuevo',
      requiresExternalVisit: false,
      possibleExternalVisit: !!analysis?.requiresExternalVisit,
      aiVisitReason: analysis?.aiVisitReason || null,
      source: 'Correo Outlook (Graph API)',
      conversationThreadId: email.conversationId,
      sourceChannel: 'Correo',
      validationsPerformed: analysis?.recommendedValidations || [],
      aiConfidence: analysis?.confidence ? Math.round(analysis.confidence * 100) : undefined,
      aiSuggestedTechnicianId: analysis?.recommendedTechnicianId || technicianId,
      aiDuplicateTicketIds: analysis?.duplicateTicketIds || [],
      aiDraftReply: analysis?.suggestedReply,
      aiMissingFields: analysis?.missingFields || [],
    });

    convertedEmails.current.set(emailId, ticket);
    setEmails((prev) =>
      prev.map((e) => (e.id === emailId ? { ...e, processed: true, matchedTicketId: ticket.id } : e))
    );

    return ticket;
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // Admin Services
  const saveService = (service: ServiceItem) => {
    if (currentUser.role !== 'Administrador') return;
    setServices((prev) => {
      const idx = prev.findIndex((s) => s.id === service.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = service;
        return next;
      }
      return [...prev, service];
    });
    addAuditEntry('Configuración de Servicio', 'services', service.id, undefined, service.name);
  };

  const deleteService = (id: string) => {
    if (currentUser.role !== 'Administrador') return;
    setServices((prev) => prev.filter((s) => s.id !== id));
    addAuditEntry('Eliminación de Servicio', 'services', id);
  };

  const toggleServiceStatus = (id: string) => {
    if (currentUser.role !== 'Administrador') return;
    setServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s))
    );
  };

  const saveArticle = (article: KnowledgeArticle) => {
    if (currentUser.role === 'Usuario') return;
    setArticles((prev) => {
      const index = prev.findIndex((item) => item.id === article.id);
      if (index < 0) return [article, ...prev];
      return prev.map((item) => item.id === article.id ? article : item);
    });
    addAuditEntry('Artículo de conocimiento guardado', 'knowledge_articles', article.id, undefined, article.title);
  };

  const saveLocation = (loc: LocationItem) => {
    if (currentUser.role !== 'Administrador') return;
    setLocations((prev) => {
      const idx = prev.findIndex((l) => l.id === loc.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = loc;
        return next;
      }
      return [...prev, loc];
    });
    addAuditEntry('Configuración de Ubicación', 'locations', loc.id, undefined, loc.name);
  };

  const saveUser = (user: User) => {
    if (currentUser.role !== 'Administrador') return;
    setUsers((prev) => {
      const idx = prev.findIndex((u) => u.id === user.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = user;
        return next;
      }
      return [...prev, user];
    });
    addAuditEntry('Gestión de Usuario', 'users', user.id, undefined, `${user.name} (${user.role})`);
  };

  return (
    <HelpDeskContext.Provider
      value={{
        tickets,
        externalVisits,
        technicians: technicians.map(tech => ({ ...tech,
          activeTicketsCount: tickets.filter(ticket => ticket.assignedTechnicianId === tech.id && !isDefinitivelyResolved(ticket)).length,
          resolvedTicketsCount: tickets.filter(ticket => ticket.assignedTechnicianId === tech.id && isDefinitivelyResolved(ticket)).length,
        })),
        locations,
        services,
        articles,
        emails,
        auditLogs,
        notifications,
        employees,
        assets,
        registryStatus,
        registryError,
        loadRegistry,
        currentUser,
        setCurrentUser,
        users,
        stats,
        activeTab,
        setActiveTab,
        ticketFilter,
        setTicketFilter,
        selectedTicketId,
        setSelectedTicketId,
        selectedVisitId,
        setSelectedVisitId,
        isAIAssistantOpen,
        setIsAIAssistantOpen,
        isGlobalSearchOpen,
        setIsGlobalSearchOpen,
        isNewTicketOpen,
        setIsNewTicketOpen,
        addTicket,
        updateTicket,
        assignTechnician,
        confirmExternalVisit,
        discardExternalVisitSuggestion,
        updateExternalVisit,
        registerUnresolvedVisit,
        scheduleVisit,
        syncOutlookEmails,
        convertEmailToTicket,
        addValidationToTicket,
        addTicketHistory,
        markNotificationRead,
        markAllNotificationsRead,
        addAuditEntry,
        saveService,
        deleteService,
        toggleServiceStatus,
        saveArticle,
        saveLocation,
        saveUser,
      }}
    >
      {children}
    </HelpDeskContext.Provider>
  );
};

export const useHelpDesk = () => {
  const context = useContext(HelpDeskContext);
  if (!context) {
    throw new Error('useHelpDesk debe ser utilizado dentro de un HelpDeskProvider');
  }
  return context;
};

export type Priority = 'Baja' | 'Media' | 'Alta' | 'Crítica';

export type TicketStatus = 
  | 'Nuevo' 
  | 'Asignado' 
  | 'En Proceso' 
  | 'Pendiente' 
  | 'En Espera' 
  | 'Esperando aprobación'
  | 'Seguimiento'
  | 'Resuelto' 
  | 'Cerrado' 
  | 'Vencido';

export type VisitStatus = 
  | 'Pendiente' 
  | 'Programada' 
  | 'Técnico asignado' 
  | 'En camino' 
  | 'En sitio' 
  | 'En atención' 
  | 'Resuelta' 
  | 'No resuelta' 
  | 'Reprogramada' 
  | 'Cancelada';

export type ExternalVisitStatus = VisitStatus;

export type UnresolvedReason = 
  | 'Falta de herramientas o repuestos'
  | 'No se encontró al usuario'
  | 'Problema requiere reemplazo de equipo'
  | 'Falla de proveedor externo'
  | 'Acceso denegado a sede'
  | 'Faltó equipo'
  | 'Faltó material'
  | 'Faltó herramienta'
  | 'Requiere proveedor'
  | 'Usuario no disponible'
  | 'Ubicación cerrada'
  | 'Falta autorización'
  | 'Falta acceso'
  | 'Requiere otra área'
  | 'Requiere infraestructura'
  | 'Requiere nueva visita'
  | 'Otro';

export type UserRole = 'Administrador' | 'Supervisor' | 'Técnico' | 'Mesa de Ayuda' | 'Usuario';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  department: string;
  active: boolean;
  technicalGroup?: string;
  adUsername?: string;
  adGroups?: string[];
  authSource?: 'Active Directory' | 'Local';
  permissions?: Partial<RolePermissions>;
}

export interface RolePermissions {
  allTickets: boolean;
  groupTickets: boolean;
  approve: boolean;
  admin: boolean;
  followAll: boolean;
  reassignWithinGroup: boolean;
  viewGeneralReports: boolean;
  manageTemplates: boolean;
}

export interface TicketParticipant {
  name: string;
  email: string;
  type: 'from' | 'to' | 'cc';
  approver?: boolean;
}

export type TicketMessageType =
  | 'reply'
  | 'solution'
  | 'follow'
  | 'question'
  | 'evidence'
  | 'remote'
  | 'visit'
  | 'provider'
  | 'inform'
  | 'internal';

export interface TicketMessage {
  id: string;
  author: string;
  email?: string;
  text: string;
  timestamp: string;
  type: TicketMessageType;
  internal: boolean;
  files: Attachment[];
  approver?: boolean;
  approval?: boolean;
  readBy?: string[];
}

export interface TicketApproval {
  required: boolean;
  status: 'pending' | 'approved' | 'rejected';
  kind?: 'authorization' | 'solution';
  approverName: string;
  approverEmail: string;
  requestedBy?: string;
  requestedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface TicketHistoryEntry {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  previousValue?: string;
  newValue?: string;
  note?: string;
}

export interface Attachment {
  id: string;
  name: string;
  size: string;
  type: string;
  url?: string;
}

export interface Ticket {
  id: string;
  ticketNumber: number;
  subject: string;
  initialRequirement: string;
  validationsPerformed: string[];
  diagnosis: string;
  solutionApplied: string;
  applicantName: string;
  applicantEmail: string;
  affectedCollaborator: string;
  extension: string;
  phone: string;
  locationId: string;
  locationName: string;
  address: string;
  department: string;
  category: string;
  subcategory: string;
  service: string;
  priority: Priority;
  status: TicketStatus;
  assignedTechnicianId: string | null;
  assignedTechnicianName: string | null;
  createdById?: string;
  createdByName?: string;
  assignedById?: string;
  assignedByName?: string;
  requiresExternalVisit: boolean;
  possibleExternalVisit: boolean;
  aiVisitReason: string | null;
  externalVisitStatus: 'No requerida' | 'Sugerida por IA' | 'Confirmada' | 'Descartada';
  externalVisitId: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  dueDate: string;
  attachments: Attachment[];
  history: TicketHistoryEntry[];
  source: 'Correo Outlook (Graph API)' | 'Portal Web' | 'Manual' | 'Telefonía';
  conversationThreadId?: string;
  ticketType?: 'Incidente' | 'Solicitud' | 'Acceso' | 'Mantenimiento';
  assignedGroup?: string;
  asset?: string;
  requesterEmployeeId?: string;
  requesterIdNumber?: string;
  assetId?: string;
  assetLocation?: string;
  assetSnapshot?: {
    code: string;
    type?: string;
    brand?: string;
    model?: string;
    serialNumber?: string;
    hostname?: string;
  };
  slaStatus?: 'Dentro' | 'En riesgo' | 'Vencido' | 'Pausado' | 'Cumplido';
  participants?: TicketParticipant[];
  messages?: TicketMessage[];
  approval?: TicketApproval;
  parentIncidentId?: string;
  problemId?: string;
  tracking?: boolean;
  operationalEvents?: { id: string; at: string; actor: string; kind: 'followup' | 'solution_proposed' | 'definitive' }[];
  followUp?: {
    reason: string;
    nextDate: string;
    note: string;
    closedBy: string;
    closedAt: string;
    definitive: boolean;
  };
  sourceChannel?: 'Portal' | 'Correo' | 'Llamada' | 'Visita';
  aiConfidence?: number;
  aiSuggestedTechnicianId?: string;
  aiDuplicateTicketIds?: string[];
  aiSuggestedSolution?: string;
  aiDraftReply?: string;
  aiMissingFields?: string[];
}

export interface ExternalVisit {
  id: string;
  ticketId: string;
  ticketNumber: number;
  requestDate: string;
  requestedBy: string;
  applicantName: string;
  affectedCollaborator: string;
  assignedTechnicianId: string;
  assignedTechnicianName: string;
  locationId: string;
  locationName: string;
  address: string;
  department: string;
  reason: string;
  priority: Priority;
  status: VisitStatus;
  scheduledDate: string;
  scheduledTime: string;
  departureTime: string | null;
  arrivalTime: string | null;
  completionTime: string | null;
  observations: string;
  evidences: { name: string; date: string; url?: string }[];
  requiredEquipment: string[];
  visitResult: {
    resolved: boolean;
    summary: string;
    unresolvedReason?: UnresolvedReason;
    unresolvedDetails?: string;
    requiresFollowUp?: boolean;
    rescheduledToDate?: string;
  } | null;
  arrivalEvidence?: {
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
    distanceMeters?: number;
    withinTolerance?: boolean;
    responsible: string;
    recordedAt: string;
  };
}

export interface Technician {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  status: 'Disponible' | 'En atención' | 'En salida técnica' | 'No disponible';
  specialties: string[];
  activeTicketsCount: number;
  pendingVisitsCount: number;
  rating: number;
  resolvedTicketsThisMonth: number;
  currentLocation?: string;
}

export interface LocationItem {
  id: string;
  name: string;
  address: string;
  tower: string;
  floor: string;
  department: string;
  coordinates: { lat: number; lng: number };
  manager: string;
  phone: string;
  extension: string;
  notes: string;
  historicalTicketsCount: number;
  frequentIssues: string[];
  associatedAssets: string[];
  assetsCount?: number;
  contactPerson?: string;
  contactPhone?: string;
  lastAssignedTechnicianName?: string;
}

export type TechnicalSiteStatus = 'urgent' | 'pending' | 'onsite' | 'scheduled' | 'resource' | 'resolved' | 'idle';

export interface TechnicalSite {
  id: string;
  name: string;
  short: string;
  icon: 'building' | 'office' | 'store' | 'park' | 'service' | string;
  status: TechnicalSiteStatus;
  assignmentType: 'operational' | 'biometric';
  scope: 'internal' | 'external';
  lat: number;
  lng: number;
  address: string;
  pending: number;
  resource: number;
  resolved: number;
  technician: string;
  visit: string;
  contact: string;
  phone?: string;
  administrator?: string;
  director?: string;
  directorId?: string;
  directorPosition?: string;
  secretary?: string;
  secretaryId?: string;
  secretaryPosition?: string;
  subLocation?: string;
  staff: string[];
  aliases: string[];
  asset: string;
  issue: string;
  report: string;
  sourceLayer?: string;
  source?: string;
  mapName?: string;
  geocodeProvider?: string;
  geocodeScore?: number | null;
  geocodeVerifiedAt?: string | null;
  coordinatesUpdatedAt?: string;
  locationHistory: Array<{ lat: number; lng: number; address: string; changedAt: string; reason?: string }>;
}

export interface TechnicalSitesDataset {
  version: number;
  sourceDate: string;
  generatedAt: string;
  sourceFile: string;
  stats: { sites: number; withCoordinates: number; withContact: number; layers: number };
  layers: string[];
  sites: TechnicalSite[];
}

export interface EmployeeRecord {
  id: string;
  idNumber: string;
  name: string;
  email: string;
  organizationalUnit: string;
  assetIds: string[];
  assetSummary: {
    total: number;
    online: number;
    recent: number;
    offline: number;
    untracked: number;
  };
  extensionSummary: {
    total: number;
    available: number;
    unavailable: number;
  };
}

export interface AssetRecord {
  id: string;
  code: string;
  type?: string;
  status: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  auditNumber?: string;
  requisitionNumber?: string;
  assignedUser?: string;
  employeeId?: string;
  jobTitle?: string;
  area?: string;
  location?: string;
  institution?: string;
  cpu?: string;
  ram?: string;
  disk?: string;
  gpu?: string;
  macAddress?: string;
  ipAddress?: string;
  hostname?: string;
  operatingSystem?: string;
  antivirus?: string;
  lastSeenAt?: string;
  replacementPlan?: string;
  replacementReason?: string;
  notes?: string;
  acquiredAt?: string;
  warrantyEndsAt?: string;
  updatedBy?: string;
  updatedAt?: string;
  createdAt?: string;
}

export interface RegistryDataset {
  version: number;
  sourceDate: string;
  generatedAt: string;
  sources: { employees: string; assets: string };
  privacy: { excludedEmployeeFields: string[]; reason: string };
  stats: {
    employees: number;
    employeesWithEmail: number;
    assets: number;
    linkedAssets: number;
    unlinkedAssetsWithEmployeeId: number;
    unassignedAssets: number;
  };
  employees: EmployeeRecord[];
  assets: AssetRecord[];
}

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  description: string;
  active: boolean;
  order: number;
  requiresVisitDefault: boolean;
  slaHours?: number;
  requiresPhysicalVisitProbability?: number;
  type?: 'Solicitud' | 'Incidente' | 'Acceso' | 'Mantenimiento';
  responsibleGroup?: string;
  firstResponseSla?: string;
  resolutionSla?: string;
  requiresApproval?: boolean;
  approver?: string;
  requiredFields?: string[];
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: string;
  service: string;
  summary: string;
  steps: string[];
  solution: string;
  tags: string[];
  author: string;
  updatedAt: string;
  views: number;
  status?: 'Publicado' | 'Borrador';
  content?: string;
  sourceTicketId?: string;
  keywords?: string[];
  recommendedValidations?: string[];
  viewsCount?: number;
}

export interface EmailMessage {
  id: string;
  conversationId: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
  receivedAt: string;
  processed: boolean;
  matchedTicketId?: string;
  hasAttachments: boolean;
  attachments?: string[];
  aiAnalysis?: {
    isSupportRequest: boolean;
    confidence: number;
    probableCategory: string;
    probableService: string;
    estimatedPriority: Priority;
    extractedApplicant: string;
    extractedCollaborator: string;
    extractedExtension: string;
    extractedLocation: string;
    extractedDepartment: string;
    requiresExternalVisit: boolean;
    aiVisitReason: string;
    recommendedValidations?: string[];
    recommendedTechnicianId?: string;
    recommendedTechnicianName?: string;
    duplicateTicketIds?: string[];
    missingFields?: string[];
    suggestedReply?: string;
  };
}

export interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  action: string;
  targetEntity: string;
  entityId: string;
  previousValue?: string;
  newValue?: string;
  ipAddress: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'ticket_assigned' | 'visit_scheduled' | 'visit_changed' | 'ticket_overdue' | 'user_reply' | 'ticket_resolved' | 'ai_alert';
  ticketId?: string;
  visitId?: string;
  read: boolean;
  createdAt: string;
}

export interface DashboardStats {
  openTickets: number;
  newTickets: number;
  assignedTickets: number;
  inProgressTickets: number;
  pendingTickets: number;
  waitingTickets: number;
  resolvedTickets: number;
  closedTickets: number;
  overdueTickets: number;
  ticketsRequiringVisit: number;
  pendingVisits: number;
  completedVisits: number;
  unassignedTickets: number;
  createdToday: number;
  resolvedToday: number;
  averageResolutionHours: number;
}

export interface TechnicalGroup {
  id: string;
  name: string;
  description: string;
  members: string[];
  categories: string[];
  active: boolean;
}

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  field: 'subject' | 'category' | 'location' | 'description';
  operator: 'contains' | 'equals';
  value: string;
  actions: {
    category?: string;
    group?: string;
    priority?: Priority;
    approver?: string;
  };
}

export interface ProblemRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  group: string;
  location: string;
  status: 'Nuevo' | 'Investigando' | 'Causa raíz identificada' | 'Resuelto';
  rootCause: string;
  workaround: string;
  correctiveAction: string;
  ticketIds: string[];
  incidentIds: string[];
  owner: string;
  createdAt: string;
  rootConfirmed: boolean;
}

export interface MajorIncident {
  id: string;
  title: string;
  signature: string;
  group: string;
  location: string;
  status: 'Abierto' | 'Monitoreando' | 'Resuelto';
  ticketIds: string[];
  createdAt: string;
  problemId?: string;
}

export interface RuleEvaluation {
  matches: AutomationRule[];
  category?: string;
  group?: string;
  priority?: Priority;
  approver?: string;
  approverEmail?: string;
}

import { EmailMessage, KnowledgeArticle, LocationItem, Priority, Technician, Ticket } from '../types';

export interface AIEngineSettings {
  classifyTickets: boolean;
  detectLocation: boolean;
  detectVisits: boolean;
  calculatePriority: boolean;
  detectDuplicates: boolean;
  suggestReplies: boolean;
  suggestSolutions: boolean;
  suggestTechnician: boolean;
  autoAssign: boolean;
  autoClose: boolean;
}

export const DEFAULT_AI_ENGINE_SETTINGS: AIEngineSettings = {
  classifyTickets: true,
  detectLocation: true,
  detectVisits: true,
  calculatePriority: true,
  detectDuplicates: true,
  suggestReplies: true,
  suggestSolutions: true,
  suggestTechnician: true,
  autoAssign: false,
  autoClose: false,
};

export interface AIEngineAnalysis {
  category: string;
  service: string;
  priority: Priority;
  locationName: string;
  locationId?: string;
  requiresExternalVisit: boolean;
  visitReason: string;
  confidence: number;
  validations: string[];
  missingFields: string[];
  clarificationDraft: string;
  replyDraft: string;
  recommendedTechnician?: Technician;
  duplicateTickets: Ticket[];
  isMassIncidentCandidate: boolean;
  relatedArticle?: KnowledgeArticle;
  recurrenceCount: number;
}

const normalize = (value: string) => value.toLocaleLowerCase('es')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9\s]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const includesAny = (text: string, words: string[]) => words.some((word) => text.includes(normalize(word)));

export function classifySupportText(subject: string, body: string) {
  const text = normalize(`${subject} ${body}`);
  const rules = [
    { words: ['impresora', 'imprimir', 'toner', 'zebra', 'papel atascado'], category: 'Impresoras', service: 'Impresoras y Multifuncionales' },
    { words: ['wifi', 'wi fi', 'internet', 'red', 'switch', 'rj45', 'cableado'], category: 'Redes', service: 'Cableado Estructurado y Red Física' },
    { words: ['outlook', 'correo', 'buzon', 'm365'], category: 'Correo', service: 'Correo Institucional (Outlook / M365)' },
    { words: ['ari', 'marcacion', 'vacaciones', 'nomina'], category: 'ARI', service: 'Sistema ARI (Recursos Humanos)' },
    { words: ['sigex', 'erp', 'informe fiscal'], category: 'SIGEX', service: 'SIGEX ERP & Sistemas de Gestión' },
    { words: ['telefono', 'extension', 'cisco', 'llamadas'], category: 'Telefonía', service: 'Telefonía IP y Comunicaciones' },
    { words: ['monitor', 'laptop', 'computadora', 'disco', 'teclado', 'pantalla'], category: 'Hardware', service: 'Computadoras y Laptops' },
    { words: ['programa', 'aplicacion', 'software', 'licencia'], category: 'Software', service: 'Software Corporativo' },
  ];
  const match = rules.find((rule) => includesAny(text, rule.words));
  return match
    ? { category: match.category, service: match.service }
    : { category: 'Soporte general', service: 'Soporte General' };
}

function findLocation(text: string, locations: LocationItem[], preferred?: string) {
  if (preferred && !/por confirmar|no especificada/i.test(preferred)) {
    return locations.find((location) => location.name === preferred) || { id: '', name: preferred };
  }
  const haystack = normalize(text);
  return locations.find((location) => {
    const meaningful = normalize(location.name).split(' ').filter((part) => part.length > 3);
    return normalize(location.name).includes(haystack) || meaningful.filter((part) => haystack.includes(part)).length >= 2;
  });
}

function technicianScore(technician: Technician, category: string, service: string, location: string) {
  const specialty = normalize(`${technician.specialties.join(' ')} ${technician.currentLocation || ''}`);
  const need = normalize(`${category} ${service}`);
  let score = technician.status === 'Disponible' ? 35 : technician.status === 'No disponible' ? -100 : 5;
  score -= technician.activeTicketsCount * 3 + technician.pendingVisitsCount * 4;
  score += technician.rating * 2;
  for (const token of need.split(' ').filter((part) => part.length > 4)) if (specialty.includes(token)) score += 12;
  for (const token of normalize(location).split(' ').filter((part) => part.length > 5)) if (specialty.includes(token)) score += 4;
  return score;
}

export function recommendTechnician(technicians: Technician[], category: string, service: string, location: string) {
  return [...technicians]
    .filter((technician) => technician.status !== 'No disponible')
    .sort((a, b) => technicianScore(b, category, service, location) - technicianScore(a, category, service, location))[0];
}

function similarTicket(ticket: Ticket, category: string, location: string, text: string) {
  if (ticket.status === 'Cerrado') return false;
  const sameLocation = location && !/confirmar/i.test(location) && normalize(ticket.locationName) === normalize(location);
  const sameCategory = [ticket.category, ticket.service].some((value) => normalize(value).includes(normalize(category)) || normalize(category).includes(normalize(value)));
  const meaningful = normalize(ticket.subject).split(' ').filter((word) => word.length > 5);
  const overlap = meaningful.filter((word) => normalize(text).includes(word)).length;
  return (sameLocation && sameCategory) || (sameLocation && overlap >= 2);
}

export function analyzeSupportEmail(
  email: EmailMessage,
  tickets: Ticket[],
  technicians: Technician[],
  locations: LocationItem[],
  articles: KnowledgeArticle[],
): AIEngineAnalysis {
  const text = `${email.subject} ${email.body}`;
  const normalized = normalize(text);
  const classified = classifySupportText(email.subject, email.body);
  const category = email.aiAnalysis?.probableCategory || classified.category;
  const service = email.aiAnalysis?.probableService || classified.service;
  const location = findLocation(text, locations, email.aiAnalysis?.extractedLocation);
  const locationName = location?.name || email.aiAnalysis?.extractedLocation || 'Ubicación por confirmar';
  const physical = includesAny(normalized, ['roto', 'no enciende', 'quemado', 'atascado', 'rodillo', 'cable', 'rj45', 'instalar', 'montar', 'reemplazo', 'herramientas', 'en sitio', 'impresora']);
  const remote = includesAny(normalized, ['outlook', 'contraseña', 'correo', 'acceso', 'permiso', 'sigex', 'ari']);
  const requiresExternalVisit = email.aiAnalysis?.requiresExternalVisit ?? (physical && !remote);
  const urgent = includesAny(normalized, ['urgente', 'sin servicio', 'todos', 'sede completa', 'produccion detenida', 'camiones esperando', 'no podemos operar']);
  const priority = email.aiAnalysis?.estimatedPriority || (urgent ? 'Alta' : 'Media');
  const missingFields: string[] = [];
  if (!email.fromName?.trim()) missingFields.push('nombre del solicitante');
  if (!email.aiAnalysis?.extractedCollaborator?.trim()) missingFields.push('colaborador afectado');
  if (!location || /confirmar/i.test(locationName)) missingFields.push('ubicación o sede');
  if (!email.aiAnalysis?.extractedExtension?.trim()) missingFields.push('extensión o teléfono');
  if (normalized.split(' ').length < 9) missingFields.push('detalle del error y validaciones realizadas');
  const duplicateTickets = tickets.filter((ticket) => similarTicket(ticket, category, locationName, text)).slice(0, 8);
  const recentBoundary = Date.now() - 90 * 24 * 60 * 60 * 1000;
  const recurrenceCount = tickets.filter((ticket) => {
    const when = new Date(ticket.createdAt).getTime();
    return when >= recentBoundary && normalize(ticket.locationName) === normalize(locationName)
      && (normalize(ticket.category).includes(normalize(category)) || normalize(ticket.service).includes(normalize(service)));
  }).length;
  const relatedArticle = articles.find((article) => normalize(`${article.category} ${article.service} ${article.tags.join(' ')}`).split(' ').some((word) => word.length > 5 && normalized.includes(word)));
  const validations = category === 'Impresoras'
    ? ['Confirmar si la impresora enciende y muestra un código de error.', 'Validar papel, tóner y cola de impresión.', 'Probar impresión desde otro equipo.']
    : category === 'Redes'
      ? ['Confirmar cuántas personas están afectadas.', 'Validar enlace, cable o señal del punto.', 'Probar conectividad desde otro equipo.']
      : ['Confirmar el mensaje de error exacto.', 'Validar si afecta a otro usuario.', 'Registrar la última acción que funcionó correctamente.'];
  const recommendedTechnician = recommendTechnician(technicians, category, service, locationName);
  const confidence = email.aiAnalysis?.confidence ?? (missingFields.length ? 0.78 : 0.91);
  const clarificationDraft = `Para poder atender su solicitud necesitamos confirmar:\n${missingFields.map((field, index) => `${index + 1}. ${field.charAt(0).toUpperCase()}${field.slice(1)}.`).join('\n')}`;
  const replyDraft = missingFields.length
    ? clarificationDraft
    : `Hola ${email.fromName || 'usuario'}, recibimos su reporte sobre “${email.subject}”. Lo clasificamos como ${category} con prioridad ${priority}${requiresExternalVisit ? ' y requiere validación para una salida técnica' : ' para atención remota inicial'}. Un técnico revisará la información y le mantendremos al tanto.`;
  return {
    category,
    service,
    priority,
    locationName,
    locationId: location?.id,
    requiresExternalVisit,
    visitReason: email.aiAnalysis?.aiVisitReason || (requiresExternalVisit
      ? 'El reporte describe una intervención física, daño de equipo o necesidad de herramientas en sitio.'
      : 'El caso puede diagnosticarse inicialmente por acceso remoto.'),
    confidence,
    validations,
    missingFields,
    clarificationDraft,
    replyDraft,
    recommendedTechnician,
    duplicateTickets,
    isMassIncidentCandidate: duplicateTickets.length >= 3,
    relatedArticle,
    recurrenceCount,
  };
}

import React, { useEffect, useMemo, useState } from 'react';
import { 
  X, 
  Truck, 
  Sparkles, 
  Clock, 
  User, 
  Phone, 
  Mail, 
  Building, 
  MapPin, 
  Tag, 
  AlertCircle, 
  CheckCircle2, 
  Plus, 
  Send, 
  FileText, 
  History, 
  Shield, 
  Paperclip,
  Wrench,
  Bot,
  MessageSquareText,
  SlidersHorizontal,
  Users,
  Copy,
  RotateCcw,
  AlertTriangle,
  Link2,
  CalendarClock,
  Eye,
  Download,
  FileImage,
  ZoomIn,
  ZoomOut,
  CircleCheckBig
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { ControlledAction, getTicketGroup, useOperations } from '../../context/OperationsContext';
import { Attachment, Ticket, TicketMessageType, TicketStatus, Priority } from '../../types';
import { isDefinitivelyResolved } from '../../lib/ticketPolicy';
import { useDialog } from '../../lib/useDialog';
import { attachmentUrl } from '../../lib/attachmentUrl';

interface TicketDetailModalProps {
  ticketId: string;
  onClose: () => void;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({ ticketId, onClose }) => {
  const { 
    tickets, 
    updateTicket, 
    technicians, 
    assignTechnician, 
    confirmExternalVisit, 
    discardExternalVisitSuggestion,
    addValidationToTicket,
    setActiveTab,
    setSelectedTicketId,
    setSelectedVisitId,
    currentUser,
    articles,
    saveArticle
  } = useHelpDesk();
  const {
    groups,
    majorIncidents,
    addTicketMessage,
    submitSolutionForApproval,
    requestApproval,
    decideApproval,
    closeDayForFollowUp,
    applyControlledAction,
    createProblemFromTicket,
    canDecideApproval,
    visibleTickets,
  } = useOperations();

  const ticket = tickets.find((t) => t.id === ticketId);
  const dialogRef = useDialog(Boolean(ticket), onClose);
  const [activeTab, setActiveModalTab] = useState<'info' | 'conversation' | 'assistant' | 'actions' | 'validations' | 'history'>('info');
  const [newValidation, setNewValidation] = useState('');
  const [diagnosis, setDiagnosis] = useState(ticket?.diagnosis || '');
  const [solution, setSolution] = useState(ticket?.solutionApplied || '');
  const [status, setStatus] = useState<TicketStatus>(ticket?.status || 'Nuevo');
  const [priority, setPriority] = useState<Priority>(ticket?.priority || 'Media');
  const [assignedTechId, setAssignedTechId] = useState(ticket?.assignedTechnicianId || '');
  const [aiAssistantDraft, setAiAssistantDraft] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [replyText, setReplyText] = useState('');
  const [replyType, setReplyType] = useState<TicketMessageType>('inform');
  const [internalNote, setInternalNote] = useState(false);
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [controlledAction, setControlledAction] = useState<ControlledAction>('waitUser');
  const [controlledTarget, setControlledTarget] = useState('');
  const [controlledApproverEmail, setControlledApproverEmail] = useState('');
  const [controlledReason, setControlledReason] = useState('');
  const [previewReady, setPreviewReady] = useState(false);
  const [followUpDate, setFollowUpDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [selectedAttachment, setSelectedAttachment] = useState<Attachment | null>(null);
  const [attachmentZoom, setAttachmentZoom] = useState(1);
  const [closureMode, setClosureMode] = useState<'day' | 'followup' | 'resolved'>('day');
  const [closureReason, setClosureReason] = useState('');
  const [closureSolution, setClosureSolution] = useState(ticket?.solutionApplied || '');
  const [closurePreview, setClosurePreview] = useState(false);
  const isPortalUser = currentUser.role === 'Usuario';

  // Approval/reopening can change this record while the detail panel stays open.
  useEffect(() => {
    if (!ticket) return;
    setStatus(ticket.status); setPriority(ticket.priority); setAssignedTechId(ticket.assignedTechnicianId || '');
  }, [ticket?.status, ticket?.priority, ticket?.assignedTechnicianId]);

  const similarTickets = useMemo(() => {
    if (!ticket) return [];
    return visibleTickets.filter((candidate) => candidate.id !== ticket.id && (candidate.category === ticket.category || (candidate.asset && candidate.asset === ticket.asset) || candidate.applicantEmail === ticket.applicantEmail)).slice(0, 5);
  }, [ticket, visibleTickets]);

  if (!ticket || !visibleTickets.some(row => row.id === ticketId)) return null;

  const isTechnician = currentUser.role === 'Técnico';
  const ownsTicket = ticket.assignedTechnicianName === currentUser.name;
  const approvalPending = ticket.approval?.status === 'pending';
  const canManageWorkflow = ['Administrador', 'Supervisor', 'Mesa de Ayuda'].includes(currentUser.role);
  const canWorkTicket = !isPortalUser && (!isTechnician || ownsTicket);
  const canEditTechnicalWork = canWorkTicket && !approvalPending && (!isTechnician || !isDefinitivelyResolved(ticket));
  const canExecuteActions = canManageWorkflow && !approvalPending;

  const visibleMessages = isPortalUser ? (ticket.messages || []).filter((message) => !message.internal) : (ticket.messages || []);
  const allAttachments = [
    ...ticket.attachments.map((file) => ({ file, origin: 'Ticket inicial' })),
    ...visibleMessages.flatMap((message) => message.files.map((file) => ({ file, origin: `${message.internal ? 'Nota interna' : 'Mensaje'} · ${message.author}` }))),
  ];
  const openAttachment = (attachment: Attachment) => { setAttachmentZoom(1); setSelectedAttachment({ ...attachment, url: attachmentUrl(attachment.url) }); };

  // Add validation item
  const handleAddValidation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newValidation.trim() || !canEditTechnicalWork) return;
    addValidationToTicket(ticket.id, newValidation.trim());
    setNewValidation('');
  };

  // Save changes
  const handleSaveChanges = () => {
    if (!canEditTechnicalWork) return;
    const technicianSubmittingSolution = isTechnician && Boolean(solution.trim()) && solution.trim() !== ticket.solutionApplied.trim();
    const changes: Partial<Ticket> = { diagnosis, solutionApplied: technicianSubmittingSolution ? ticket.solutionApplied : solution };
    if (canManageWorkflow) {
      changes.status = status;
      changes.priority = priority;
    }
    const saved = updateTicket(
      ticket.id,
      changes,
      `Actualización manual de ticket por ${currentUser.name}`
    );
    if (!saved) { setSaveError('No se guardó el cambio. Verifica la solución documentada, el estado y los permisos de aprobación.'); setSaveSuccess(false); return; }
    setSaveError('');

    if (technicianSubmittingSolution) submitSolutionForApproval(ticket.id, solution);

    if (canManageWorkflow && assignedTechId && assignedTechId !== ticket.assignedTechnicianId) {
      assignTechnician(ticket.id, assignedTechId);
    }

    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  // Consult Gemini AI for recommendations
  const handleAiConsult = async () => {
    setIsAiLoading(true);
    try {
      const res = await fetch('/api/ai/assistant', {
        signal: AbortSignal.timeout(30000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Recomienda procedimiento de atención técnica para el ticket: ${ticket.subject}. Requerimiento: ${ticket.initialRequirement}. Ubicación: ${ticket.locationName}.`,
          context: { ticket },
        }),
      });
      if (!res.ok) throw new Error('Asistente no disponible');
      const data = await res.json();
      setAiAssistantDraft(data.reply || 'No se recibió respuesta del asistente.');
    } catch {
      setAiAssistantDraft('El asistente no está disponible. No se generó un diagnóstico; consulta la base de conocimiento o vuelve a intentarlo.');
    } finally {
      setIsAiLoading(false);
    }
  };

  const diagnosticPlaybooks: Record<string, string[]> = {
    Hardware: ['Confirmar el síntoma y el activo afectado.', 'Revisar energía, conexiones y periféricos.', 'Validar eventos o mensajes de error.', 'Determinar si requiere repuesto o proveedor.', 'Confirmar el resultado con el usuario.'],
    Infraestructura: ['Validar enlace físico y energía.', 'Revisar dirección IP, gateway y DNS.', 'Probar conectividad con gateway y recursos internos.', 'Validar puerto, cableado, VLAN o PoE.', 'Comprobar si existen otros usuarios afectados.'],
    Redes: ['Validar enlace físico y adaptador.', 'Revisar IP, gateway y DNS.', 'Probar ping y resolución de nombres.', 'Validar switch, VLAN y cobertura.', 'Documentar alcance e impacto.'],
    Colaboración: ['Confirmar conectividad general.', 'Validar credenciales y estado de la cuenta.', 'Revisar sesión de Microsoft 365.', 'Validar perfil y credenciales almacenadas.', 'Probar nuevamente con el usuario.'],
    'Identidad y Accesos': ['Identificar usuario y recurso.', 'Confirmar rol o permiso requerido.', 'Verificar aprobación obligatoria.', 'Validar pertenencia a grupos.', 'Documentar el permiso aplicado.'],
    General: ['Confirmar el síntoma.', 'Identificar usuario, ubicación y equipo.', 'Reproducir o validar el problema.', 'Documentar cada comprobación.', 'Confirmar el resultado antes del cierre.'],
  };
  const playbook = diagnosticPlaybooks[ticket.category] || diagnosticPlaybooks.General;
  const risks = [
    ticket.approval?.status === 'pending' && 'El ticket requiere aprobación antes de ejecutar el cambio.',
    ticket.parentIncidentId && `Está vinculado al incidente ${ticket.parentIncidentId}; revisa su alcance antes de trabajar de forma aislada.`,
    (ticket.slaStatus === 'Vencido' || new Date(ticket.dueDate) < new Date()) && 'El objetivo de SLA se encuentra vencido.',
    ['Alta', 'Crítica'].includes(ticket.priority) && `Prioridad ${ticket.priority}: valida impacto, alcance y comunicación.`,
    similarTickets.length >= 3 && `Existen ${similarTickets.length} antecedentes relacionados; puede tratarse de una recurrencia.`,
  ].filter(Boolean) as string[];
  const summary = `${ticket.id} · ${ticket.status} · Prioridad ${ticket.priority}. ${ticket.subject}. Solicitante: ${ticket.applicantName}; sede: ${ticket.locationName}; técnico: ${ticket.assignedTechnicianName || 'sin asignar'}. ${ticket.diagnosis ? `Diagnóstico: ${ticket.diagnosis}.` : 'Diagnóstico pendiente.'} ${ticket.solutionApplied ? `Solución: ${ticket.solutionApplied}.` : 'Solución pendiente.'}`;
  const templates: Record<string, string> = {
    userCreated: `Buenas tardes, ${ticket.applicantName}:\n\nLa cuenta solicitada fue creada. Usuario: [USUARIO]. La contraseña temporal debe cambiarse al iniciar sesión.\n\nSaludos,\nMesa de Ayuda TI`,
    passwordReset: `Buenas tardes, ${ticket.applicantName}:\n\nSe restableció la contraseña de su cuenta. Utilice la credencial temporal suministrada por el canal autorizado y cámbiela al iniciar sesión.\n\nSaludos,\nMesa de Ayuda TI`,
    requestScreenshot: `Buenas tardes, ${ticket.applicantName}:\n\nPara continuar con ${ticket.id}, por favor adjunte una captura completa del mensaje de error.\n\nSaludos,\nMesa de Ayuda TI`,
    requestIP: `Buenas tardes, ${ticket.applicantName}:\n\nPor favor indíquenos la dirección IP y el nombre del equipo afectado para continuar el diagnóstico.`,
    remoteAccess: `Buenas tardes, ${ticket.applicantName}:\n\nIndíquenos una franja de disponibilidad para realizar acceso remoto al equipo.`,
    printerSolved: `Buenas tardes, ${ticket.applicantName}:\n\nLa incidencia de impresión fue corregida y validada. Por favor confirme que puede imprimir correctamente para completar el cierre de ${ticket.id}.\n\nSaludos,\nMesa de Ayuda TI`,
    provider: `Buenas tardes, ${ticket.applicantName}:\n\nEl equipo fue remitido al proveedor. Mantendremos el ticket en seguimiento hasta recibir el diagnóstico definitivo.`,
  };
  const suggestedReply = ticket.status === 'Esperando aprobación'
    ? `Buenas tardes, ${ticket.applicantName}:\n\nSu solicitud ${ticket.id} está pendiente de la aprobación requerida. Una vez recibida, continuaremos con la atención.\n\nSaludos,\nMesa de Ayuda TI`
    : `Buenas tardes, ${ticket.applicantName}:\n\nEstamos atendiendo su solicitud ${ticket.id}, relacionada con ${ticket.subject.toLowerCase()}. Le informaremos cualquier avance o dato adicional requerido.\n\nSaludos,\nMesa de Ayuda TI`;
  const suggestedSolution = `Borrador de solución para ${ticket.id}\n\nValidaciones recomendadas:\n${playbook.map((item, index) => `${index + 1}. ${item}`).join('\n')}\n\nAntes de registrar la solución, confirma el resultado y documenta únicamente las acciones realmente ejecutadas.`;

  const sendReply = () => {
    if (!replyText.trim() || !canWorkTicket || (approvalPending && !internalNote)) return;
    addTicketMessage(ticket.id, replyText, internalNote ? 'internal' : replyType, internalNote, replyFiles);
    setReplyText(''); setReplyFiles([]); setInternalNote(false); setReplyType('inform');
  };

  const controlledDescription = () => {
    if (controlledAction === 'waitUser') return `Estado ${ticket.status} → En Espera; SLA → Pausado.`;
    if (controlledAction === 'resume') return `Estado ${ticket.status} → En Proceso; SLA → Dentro.`;
    if (controlledAction === 'priorityHigh') return `Prioridad ${ticket.priority} → Alta.`;
    if (controlledAction === 'changePriority') return `Prioridad ${ticket.priority} → ${controlledTarget || 'selecciona una prioridad'}.`;
    if (controlledAction === 'reassignGroup') return `Grupo ${getTicketGroup(ticket)} → ${controlledTarget || 'selecciona un grupo'}.`;
    if (controlledAction === 'requestApproval') return `Solicitar aprobación a ${controlledTarget || 'selecciona un aprobador'}${controlledApproverEmail ? ` (${controlledApproverEmail})` : ''} y pausar SLA.`;
    return `Vincular ${ticket.id} al incidente ${controlledTarget || 'selecciona un incidente'}.`;
  };

  const runControlledAction = () => {
    if (!controlledReason.trim() || !canExecuteActions) return;
    if (controlledAction === 'requestApproval') requestApproval(ticket.id, controlledTarget, controlledApproverEmail, controlledReason);
    else applyControlledAction(ticket.id, controlledAction, controlledTarget, controlledReason);
    setControlledReason(''); setControlledApproverEmail(''); setPreviewReady(false);
  };

  const closureDescription = () => {
    if (closureMode === 'day') return `Cerrará ${ticket.id} dentro de la jornada actual. Quedará registrado como atención completada hoy.`;
    if (closureMode === 'followup') return `Moverá ${ticket.id} a Seguimiento hasta ${followUpDate}. No se contabilizará como resolución definitiva.`;
    return `Marcará ${ticket.id} como Resuelto con una solución definitiva documentada.`;
  };

  const runClosure = () => {
    if (!closureReason.trim() || !canExecuteActions) return;
    if (closureMode === 'day' && !(closureSolution || ticket.solutionApplied).trim()) return;
    if (closureMode === 'day') updateTicket(ticket.id, { status: 'Cerrado', solutionApplied: closureSolution || ticket.solutionApplied }, `Cerrado en jornada por ${currentUser.name}. Motivo: ${closureReason}`);
    if (closureMode === 'followup') closeDayForFollowUp(ticket.id, 'Seguimiento siguiente jornada', followUpDate, closureReason);
    if (closureMode === 'resolved') {
      if (!closureSolution.trim()) return;
      const finalText = `${closureSolution.trim()}\n\nConfirmación de cierre: ${closureReason.trim()}`;
      updateTicket(ticket.id, { status: 'Resuelto', tracking: false, solutionApplied: finalText }, `Resuelto definitivamente por ${currentUser.name}. Confirmación: ${closureReason}`);
    }
    setClosureReason(''); setClosurePreview(false);
  };

  const createKnowledgeDraft = () => {
    const id = `KB-${String(articles.length + 1).padStart(2, '0')}`;
    saveArticle({
      id,
      title: ticket.subject,
      category: ticket.category,
      service: ticket.service,
      summary: `Borrador generado desde ${ticket.id}. Debe revisarse antes de publicar.`,
      steps: ticket.validationsPerformed.length ? ticket.validationsPerformed : playbook,
      solution: ticket.solutionApplied,
      tags: [ticket.category, ticket.id],
      author: currentUser.name,
      updatedAt: new Date().toISOString().slice(0, 10),
      views: 0,
      status: 'Borrador',
      content: ticket.solutionApplied || suggestedSolution,
      sourceTicketId: ticket.id,
    });
    setActiveTab('knowledge');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={`Detalle del ticket ${ticket.id}`} tabIndex={-1} className="flex h-[94dvh] w-full max-w-6xl flex-col rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Modal Topbar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-bold text-blue-400 bg-blue-500/10 border border-blue-500/30 px-2.5 py-1 rounded-xl">
              {ticket.id}
            </span>
            <div>
              <h2 className="text-sm font-bold text-white max-w-md truncate">
                {ticket.subject}
              </h2>
              <div className="text-[11px] text-slate-400">
                Creado: {ticket.createdAt.slice(0, 16).replace('T', ' ')} • Vence:{' '}
                {ticket.dueDate.slice(0, 16).replace('T', ' ')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isPortalUser && <button
              onClick={handleAiConsult}
              disabled={isAiLoading}
              className="flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25 transition"
            >
              <Sparkles className={`h-3.5 w-3.5 ${isAiLoading ? 'animate-spin' : ''}`} />
              <span>{isAiLoading ? 'Analizando...' : 'Consultar IA'}</span>
            </button>}

            <button
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 p-1.5 text-slate-400 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* AI Suggested Visit Action Banner (Section 3) */}
        {ticket.possibleExternalVisit && ticket.externalVisitStatus === 'Sugerida por IA' && (
          <div className="border-b border-amber-500/30 bg-gradient-to-r from-amber-950/40 via-slate-900 to-amber-950/30 px-6 py-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Sparkles className="h-4 w-4 text-amber-400 mt-0.5 animate-pulse" />
                <div>
                  <span className="text-xs font-bold text-amber-300">
                    IA: Posible Salida Técnica Detectada
                  </span>
                  <p className="text-[11px] text-amber-200/90 leading-tight">
                    {ticket.aiVisitReason}
                  </p>
                </div>
              </div>

              {canExecuteActions && <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  onClick={() => discardExternalVisitSuggestion(ticket.id)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-300 hover:bg-slate-700 transition"
                >
                  Descartar
                </button>
                <button
                  onClick={() => confirmExternalVisit(ticket.id)}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1 text-xs font-semibold text-white shadow-md shadow-amber-600/20 hover:bg-amber-500 transition"
                >
                  <Truck className="h-3.5 w-3.5" />
                  <span>Confirmar Salida Técnica</span>
                </button>
              </div>}
            </div>
          </div>
        )}

        {/* If External Visit Already Confirmed */}
        {ticket.requiresExternalVisit && (
          <div className="border-b border-blue-500/30 bg-blue-950/20 px-6 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-blue-300">
              <Truck className="h-4 w-4 text-blue-400" />
              <span>
                Este ticket tiene una salida técnica programada:{' '}
                <strong className="text-white">{ticket.externalVisitId}</strong> ({ticket.locationName})
              </span>
            </div>
            {ticket.externalVisitId && !isPortalUser && (
              <button
                onClick={() => {
                  setSelectedVisitId(ticket.externalVisitId);
                  setActiveTab('visits');
                  onClose();
                }}
                className="text-xs text-blue-400 underline hover:text-blue-200"
              >
                Ver salida técnica
              </button>
            )}
          </div>
        )}

        {/* AI Recommendations panel (if generated) */}
        {aiAssistantDraft && (
          <div className="border-b border-indigo-500/30 bg-indigo-950/30 px-6 py-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-300">
                <Bot className="h-4 w-4" />
                <span>Recomendación Técnica del Asistente de IA:</span>
              </div>
              <button
                onClick={() => setAiAssistantDraft(null)}
                className="text-[10px] text-indigo-400 hover:text-white"
              >
                Cerrar
              </button>
            </div>
            <div className="mt-2 text-xs leading-relaxed text-indigo-200 whitespace-pre-wrap rounded-xl bg-slate-950/70 p-3 border border-indigo-500/20">
              {aiAssistantDraft}
            </div>
          </div>
        )}

        {/* Sub-tabs: Info, Validations, History */}
        <div className="flex overflow-x-auto border-b border-slate-800 bg-slate-950/50 px-6">
          <button
            onClick={() => setActiveModalTab('info')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
              activeTab === 'info'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Detalles & Resolución
          </button>
          <button
            onClick={() => setActiveModalTab('conversation')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition flex items-center gap-1.5 ${activeTab === 'conversation' ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          >
            <MessageSquareText className="h-3.5 w-3.5" /> Conversación
            <span className="rounded-full bg-slate-800 px-1.5 text-[10px]">{ticket.messages?.length || 0}</span>
          </button>
          {!isPortalUser && <button
            onClick={() => setActiveModalTab('assistant')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition flex items-center gap-1.5 ${activeTab === 'assistant' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          ><Sparkles className="h-3.5 w-3.5" /> Asistente</button>}
          {canManageWorkflow && <button
            onClick={() => setActiveModalTab('actions')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition flex items-center gap-1.5 ${activeTab === 'actions' ? 'border-amber-500 text-amber-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
          ><SlidersHorizontal className="h-3.5 w-3.5" /> Acciones</button>}
          {!isPortalUser && <button
            onClick={() => setActiveModalTab('validations')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === 'validations'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Validaciones Realizadas</span>
            <span className="rounded-full bg-slate-800 px-1.5 py-0.2 text-[10px] text-slate-300 font-mono">
              {ticket.validationsPerformed.length}
            </span>
          </button>}
          {!isPortalUser && <button
            onClick={() => setActiveModalTab('history')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Historial & Auditoría</span>
            <span className="rounded-full bg-slate-800 px-1.5 py-0.2 text-[10px] text-slate-300 font-mono">
              {ticket.history.length}
            </span>
          </button>}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {approvalPending && <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200"><b>{ticket.approval?.kind === 'solution' ? 'Solución pendiente de aprobación' : 'Ticket bloqueado por aprobación'}</b><p className="mt-1 text-[10px] text-amber-200/80">{ticket.approval?.kind === 'solution' ? `La solución propuesta por ${ticket.approval.requestedBy || ticket.assignedTechnicianName || 'el técnico'} está en revisión. El ticket permanece Resuelto, pero no se cerrará hasta que un supervisor o administrador la apruebe.` : `No se puede ejecutar trabajo, cambiar estado, prioridad, asignación, salida técnica ni cierre hasta que ${ticket.approval?.approverName} apruebe. Solo se permiten notas internas de seguimiento.`}</p></div>}
          {isTechnician && !ownsTicket && <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200"><b>Acceso de solo lectura</b><p className="mt-1 text-[10px] text-rose-200/80">Este ticket pertenece a {ticket.assignedTechnicianName || 'otro responsable'}. Los técnicos solo pueden trabajar en sus propios tickets.</p></div>}
          {activeTab === 'info' && (
            <div className="space-y-6">
              {/* Row 1: Status & Assignee Controls */}
              {canManageWorkflow ? <div className="grid gap-4 sm:grid-cols-3 rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                <div data-detail-field="estado" data-detail-value={status}>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Estado del Ticket
                  </label>
                  <select
                    disabled={approvalPending}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TicketStatus)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="Nuevo">Nuevo</option>
                    <option value="Asignado">Asignado</option>
                    <option value="En Proceso">En Proceso</option>
                    <option value="Pendiente">Pendiente</option>
                    <option value="En Espera">En Espera</option>
                    <option value="Esperando aprobación">Esperando aprobación</option>
                    <option value="Seguimiento">Seguimiento</option>
                    <option value="Resuelto">Resuelto</option>
                    <option value="Cerrado">Cerrado</option>
                  </select>
                </div>

                <div data-detail-field="prioridad" data-detail-value={priority}>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Prioridad
                  </label>
                  <select
                    disabled={approvalPending}
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="Baja">Baja</option>
                    <option value="Media">Media</option>
                    <option value="Alta">Alta</option>
                    <option value="Crítica">Crítica</option>
                  </select>
                </div>

                <div data-detail-field="tecnico">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Técnico Asignado
                  </label>
                  <select
                    disabled={approvalPending}
                    value={assignedTechId}
                    onChange={(e) => setAssignedTechId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Sin Técnico Asignado</option>
                    {technicians.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div> : <div className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-950/50 p-4 sm:grid-cols-3">
                <div data-detail-field="estado" data-detail-value={ticket.status}><span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">Estado</span><b className="mt-1 block text-xs text-blue-300">{ticket.status}</b></div>
                <div data-detail-field="prioridad" data-detail-value={ticket.priority}><span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">Prioridad</span><b className="mt-1 block text-xs text-slate-200">{ticket.priority}</b></div>
                <div data-detail-field="tecnico"><span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">Técnico</span><b className="mt-1 block text-xs text-slate-200">{ticket.assignedTechnicianName || 'Pendiente de asignación'}</b></div>
              </div>}

              {/* Section 7 Data Fields: Solicitante & Ubicación */}
              <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-slate-800 bg-slate-950/40 p-4 text-xs">
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                    Datos del Solicitante y Colaborador
                  </span>
                  <div>
                    <span className="text-slate-500">Solicitante:</span>{' '}
                    <span className="font-semibold text-slate-200">{ticket.applicantName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Colaborador Afectado:</span>{' '}
                    <span className="font-semibold text-slate-200">{ticket.affectedCollaborator}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Correo:</span>{' '}
                    <span className="font-semibold text-blue-400">{ticket.applicantEmail}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Extensión / Teléfono:</span>{' '}
                    <span className="font-semibold text-slate-200">{ticket.extension} • {ticket.phone}</span>
                  </div>
                  {ticket.requesterIdNumber && <div>
                    <span className="text-slate-500">Cédula:</span>{' '}
                    <span className="font-mono font-semibold text-cyan-300">{ticket.requesterIdNumber}</span>
                  </div>}
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                    Ubicación y Clasificación
                  </span>
                  <div>
                    <span className="text-slate-500">Ubicación / Sede:</span>{' '}
                    <span className="font-semibold text-slate-200">{ticket.locationName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Dirección:</span>{' '}
                    <span className="text-slate-300">{ticket.address}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Departamento:</span>{' '}
                    <span className="text-slate-300">{ticket.department}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Servicio & Categoría:</span>{' '}
                    <span className="text-slate-300">{ticket.service} ({ticket.category} / {ticket.subcategory})</span>
                  </div>
                  {ticket.assetSnapshot && <div>
                    <span className="text-slate-500">Equipo relacionado:</span>{' '}
                    <span className="font-semibold text-cyan-300">{[ticket.assetSnapshot.code, ticket.assetSnapshot.brand, ticket.assetSnapshot.model].filter(Boolean).join(' · ')}</span>
                  </div>}
                  {ticket.assetLocation && <div>
                    <span className="text-slate-500">Ubicación en inventario:</span>{' '}
                    <span className="text-slate-300">{ticket.assetLocation}</span>
                  </div>}
                </div>
              </div>

              {/* Requerimiento Inicial */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Requerimiento Inicial
                </label>
                <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {ticket.initialRequirement}
                </div>
              </div>

              {/* Diagnóstico & Solución Aplicada (Section 8) */}
              {canEditTechnicalWork ? <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Diagnóstico Técnico
                  </label>
                  <textarea
                    rows={4}
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="Describe la causa raíz encontrada (ej: falla en rodillo, conector quemado, perfil corrupto)..."
                    className="w-full rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Solución Aplicada
                  </label>
                  <textarea
                    rows={4}
                    value={solution}
                    onChange={(e) => setSolution(e.target.value)}
                    placeholder="Describe la solución realizada antes de dar el ticket por resuelto..."
                    className="w-full rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div> : <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Diagnóstico técnico</label><div className="min-h-20 rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">{ticket.diagnosis || 'Pendiente'}</div></div>
                <div><label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">Solución aplicada</label><div className="min-h-20 rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">{ticket.solutionApplied || 'Pendiente'}</div></div>
              </div>}

              {/* Attachments Section */}
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                  Archivos adjuntos del ticket y conversación ({allAttachments.length})
                </label>
                {allAttachments.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                    No se adjuntaron capturas o archivos en este ticket.
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {allAttachments.map(({ file: att, origin }, i) => (
                      <button
                        key={`${att.id}-${i}`}
                        onClick={() => openAttachment(att)}
                        className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-left text-xs text-slate-300"
                      >
                        <Paperclip className="h-3.5 w-3.5 text-blue-400" />
                        <span className="min-w-0 flex-1"><b className="block truncate font-medium">{att.name}</b><small className="text-[9px] text-slate-500">{origin} · {att.size}</small></span>
                        {!att.url && <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[8px] text-amber-300">Contenido no disponible</span>}
                        <Eye className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'conversation' && (
            <div className="space-y-5">
              {ticket.approval?.required && (
                <div className={`rounded-2xl border p-4 ${ticket.approval.status === 'approved' ? 'border-emerald-500/30 bg-emerald-500/10' : ticket.approval.status === 'rejected' ? 'border-rose-500/30 bg-rose-500/10' : 'border-amber-500/30 bg-amber-500/10'}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><b className="text-xs text-slate-100">{ticket.approval.kind === 'solution' ? `Solución ${ticket.approval.status === 'pending' ? 'pendiente de revisión' : ticket.approval.status === 'approved' ? 'aprobada' : 'devuelta'}` : `Aprobación ${ticket.approval.status === 'pending' ? 'requerida' : ticket.approval.status === 'approved' ? 'recibida' : 'rechazada'}`}</b><p className="mt-1 text-[11px] text-slate-400">{ticket.approval.kind === 'solution' && ticket.approval.requestedBy ? `Propuesta por ${ticket.approval.requestedBy} · ` : ''}{ticket.approval.approverName} {ticket.approval.approverEmail && `· ${ticket.approval.approverEmail}`}</p></div>
                    {ticket.approval.status === 'pending' && canDecideApproval(ticket) && <div className="flex gap-2"><button onClick={() => decideApproval(ticket.id, false)} className="rounded-xl border border-rose-500/30 px-3 py-1.5 text-[10px] text-rose-300">{ticket.approval.kind === 'solution' ? 'Devolver solución' : 'Rechazar'}</button><button onClick={() => decideApproval(ticket.id, true)} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-[10px] font-semibold text-white">{ticket.approval.kind === 'solution' ? 'Aprobar y cerrar' : 'Aprobar'}</button></div>}
                  </div>
                  {ticket.approval.status === 'pending' && !canDecideApproval(ticket) && <p className="mt-3 text-[10px] text-amber-300">Solo {ticket.approval.approverName} o un administrador puede decidir esta aprobación.</p>}
                </div>
              )}
              <div>
                <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500"><Users className="h-3.5 w-3.5" /> Participantes</div>
                <div className="flex flex-wrap gap-2">{(ticket.participants || [{ name: ticket.applicantName, email: ticket.applicantEmail, type: 'from' as const }]).map((participant, index) => <span key={`${participant.email}-${index}`} className={`rounded-full border px-2 py-1 text-[10px] ${participant.approver ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>{participant.approver ? '✓ ' : ''}{participant.name} · {participant.type.toUpperCase()}</span>)}</div>
              </div>
              <div className="space-y-3">
                {visibleMessages.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">Aún no hay mensajes registrados.</div> : visibleMessages.map((message) => <article key={message.id} className={`rounded-2xl border p-4 ${message.internal ? 'border-amber-500/20 bg-amber-500/5' : message.author === currentUser.name ? 'border-blue-500/20 bg-blue-500/5' : 'border-slate-800 bg-slate-950/50'}`}><div className="flex items-center justify-between gap-2"><b className="text-xs text-slate-200">{message.author}</b><div className="flex gap-2"><span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">{message.internal ? 'Nota interna · Solo equipo interno' : message.type}</span><time className="text-[9px] text-slate-600">{new Date(message.timestamp).toLocaleString('es-PA')}</time></div></div><p className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-300">{message.text}</p>{message.files.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{message.files.map((file) => <button key={file.id} onClick={() => openAttachment(file)} className="rounded-lg bg-slate-800 px-2 py-1 text-[9px] text-blue-300 hover:bg-slate-700"><Paperclip className="mr-1 inline h-3 w-3" />{file.name}{!file.url && <span className="ml-1 text-amber-300">· no disponible</span>}</button>)}</div>}</article>)}
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                <div className="mb-3 flex flex-wrap gap-2">
                  <select disabled={!canWorkTicket || approvalPending} value={replyType} onChange={(event) => { setReplyType(event.target.value as TicketMessageType); setInternalNote(false); }} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[10px] text-slate-300 disabled:opacity-40"><option value="inform">Informar / confirmar</option><option value="solution">Dar solución</option><option value="follow">Dar seguimiento</option><option value="question">Consultar al solicitante</option><option value="evidence">Solicitar evidencia</option><option value="remote">Solicitar acceso remoto</option><option value="visit">Coordinar visita</option><option value="provider">Esperando proveedor / repuesto</option></select>
                  {currentUser.role !== 'Usuario' && <button disabled={!canWorkTicket} onClick={() => setInternalNote(!internalNote)} className={`rounded-xl border px-3 py-2 text-[10px] disabled:opacity-40 ${internalNote ? 'border-amber-500/40 bg-amber-500/10 text-amber-300' : 'border-slate-700 bg-slate-900 text-slate-300'}`}>Nota interna</button>}
                  {currentUser.role !== 'Usuario' && <select disabled={!canWorkTicket || approvalPending} defaultValue="" onChange={(event) => { if (templates[event.target.value]) setReplyText(templates[event.target.value]); event.target.value = ''; }} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[10px] text-slate-300 disabled:opacity-40"><option value="">Plantillas rápidas</option><option value="userCreated">Usuario creado</option><option value="passwordReset">Restablecimiento de contraseña</option><option value="requestScreenshot">Solicitar captura</option><option value="requestIP">Solicitar IP / equipo</option><option value="remoteAccess">Coordinar acceso remoto</option><option value="printerSolved">Impresora solucionada</option><option value="provider">Caso enviado a proveedor</option></select>}
                </div>
                <div className={`mb-2 rounded-xl px-3 py-2 text-[10px] ${internalNote ? 'bg-amber-500/10 text-amber-300' : 'bg-blue-500/10 text-blue-300'}`}>{internalNote ? 'Esta nota solo será visible para el equipo interno.' : 'La respuesta quedará registrada y será visible para el solicitante.'}</div>
                <textarea disabled={!canWorkTicket || (approvalPending && !internalNote)} value={replyText} onChange={(event) => setReplyText(event.target.value)} rows={6} placeholder={approvalPending && !internalNote ? 'Activa Nota interna para documentar mientras se espera la aprobación.' : 'Escribe una respuesta...'} className="w-full resize-none rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-slate-200 focus:border-blue-500 focus:outline-none disabled:opacity-50" />
                {replyFiles.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{replyFiles.map((file, index) => <span key={`${file.name}-${index}`} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[9px] text-slate-300"><Paperclip className="h-3 w-3 text-blue-400" />{file.name}<button type="button" aria-label={`Quitar ${file.name}`} title="Quitar antes de enviar" onClick={() => setReplyFiles((files) => files.filter((_, fileIndex) => fileIndex !== index))} className="ml-1 rounded p-0.5 text-slate-500 hover:bg-slate-700 hover:text-rose-300"><X className="h-3 w-3" /></button></span>)}</div>}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><label className={`rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[10px] text-slate-300 ${!canWorkTicket || (approvalPending && !internalNote) ? 'pointer-events-none opacity-40' : 'cursor-pointer'}`}><Paperclip className="mr-1 inline h-3.5 w-3.5" /> Adjuntar archivos<input disabled={!canWorkTicket || (approvalPending && !internalNote)} type="file" multiple className="hidden" onChange={(event) => setReplyFiles((files) => [...files, ...Array.from(event.target.files || [])])} /></label><div className="flex items-center gap-2">{replyFiles.length > 0 && <span className="text-[10px] text-slate-500">{replyFiles.length} archivo(s) listo(s)</span>}<button onClick={sendReply} disabled={!replyText.trim() || !canWorkTicket || (approvalPending && !internalNote)} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"><Send className="mr-1 inline h-4 w-4" /> {internalNote ? 'Guardar nota' : 'Responder'}</button></div></div>
              </div>
            </div>
          )}

          {activeTab === 'assistant' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/5 p-4"><div className="flex items-start justify-between gap-3"><div><b className="flex items-center gap-2 text-xs text-indigo-300"><Sparkles className="h-4 w-4" /> Resumen automático</b><p className="mt-2 text-xs leading-relaxed text-slate-300">{summary}</p></div><button onClick={() => navigator.clipboard?.writeText(summary)} className="rounded-lg border border-indigo-500/20 p-2 text-indigo-300" title="Copiar resumen"><Copy className="h-4 w-4" /></button></div></div>
              <div className="grid gap-4 lg:grid-cols-2"><div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4"><h3 className="mb-3 text-xs font-bold text-slate-200">Checklist recomendado</h3><ol className="space-y-2">{playbook.map((step, index) => <li key={step} className="flex gap-2 text-[11px] text-slate-400"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-[9px] text-blue-300">{index + 1}</span>{step}</li>)}</ol></div><div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4"><h3 className="mb-3 text-xs font-bold text-slate-200">Riesgos y controles</h3>{risks.length ? <div className="space-y-2">{risks.map((risk) => <div key={risk} className="flex gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 p-2 text-[10px] text-amber-200"><AlertTriangle className="h-3.5 w-3.5 shrink-0" />{risk}</div>)}</div> : <div className="rounded-xl bg-emerald-500/10 p-3 text-[10px] text-emerald-300">No se detectaron bloqueos destacados.</div>}</div></div>
              <div className="flex flex-wrap gap-2"><button onClick={() => { setReplyText(suggestedReply); setReplyType('inform'); setActiveModalTab('conversation'); }} className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-300">Sugerir respuesta</button><button onClick={() => { setReplyText(suggestedSolution); setReplyType('solution'); setActiveModalTab('conversation'); }} className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-300">Sugerir solución</button><button disabled={!canExecuteActions} onClick={() => createProblemFromTicket(ticket.id)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 disabled:opacity-40"><Wrench className="mr-1 inline h-4 w-4" /> Crear problema</button><button onClick={createKnowledgeDraft} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300"><FileText className="mr-1 inline h-4 w-4" /> Crear borrador KB</button><button onClick={() => { const report = `INFORME TÉCNICO\n${summary}\n\nVALIDACIONES\n${ticket.validationsPerformed.join('\n')}\n\nHISTORIAL\n${ticket.history.map((item) => `${item.timestamp} - ${item.action}`).join('\n')}`; navigator.clipboard?.writeText(report); }} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300"><FileText className="mr-1 inline h-4 w-4" /> Copiar informe técnico</button></div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4"><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-bold text-slate-200">Casos similares y antecedentes</h3><span className="rounded-full bg-blue-500/10 px-2 py-1 text-[10px] text-blue-300">{similarTickets.length}</span></div>{similarTickets.length === 0 ? <p className="text-[10px] text-slate-500">No se encontraron casos relacionados.</p> : <div className="space-y-2">{similarTickets.map((similar) => <button key={similar.id} onClick={() => setSelectedTicketId(similar.id)} className="flex w-full items-center justify-between rounded-xl border border-slate-800 p-3 text-left hover:bg-slate-800"><span><b className="block text-[11px] text-slate-200">{similar.subject}</b><small className="text-[9px] text-slate-500">{similar.id} · {similar.status} · {similar.applicantName}</small></span><Link2 className="h-4 w-4 text-slate-600" /></button>)}</div>}</div>
            </div>
          )}

          {activeTab === 'actions' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4"><b className="text-xs text-amber-300">Acciones controladas</b><p className="mt-1 text-[10px] text-amber-200/70">Todo cambio exige motivo, vista previa y queda registrado en auditoría. No ejecuta acciones externas.</p></div>
              <div className="grid gap-3 sm:grid-cols-2"><select disabled={!canExecuteActions} value={controlledAction} onChange={(event) => { setControlledAction(event.target.value as ControlledAction); setControlledTarget(''); setControlledApproverEmail(''); setPreviewReady(false); }} className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-slate-300 disabled:opacity-40"><option value="waitUser">Poner en espera por usuario</option><option value="resume">Reanudar atención</option><option value="changePriority">Cambiar prioridad</option><option value="reassignGroup">Reasignar a grupo</option><option value="requestApproval">Solicitar aprobación interna</option><option value="linkIncident">Vincular a incidente principal</option></select>
                {controlledAction === 'changePriority' && <select value={controlledTarget} onChange={(event) => { setControlledTarget(event.target.value); setPreviewReady(false); }} className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-slate-300"><option value="">Selecciona prioridad</option><option>Baja</option><option>Media</option><option>Alta</option><option>Crítica</option></select>}
                {controlledAction === 'reassignGroup' && <select value={controlledTarget} onChange={(event) => setControlledTarget(event.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-slate-300"><option value="">Selecciona un grupo</option>{groups.map((group) => <option key={group.id}>{group.name}</option>)}</select>}
                {controlledAction === 'requestApproval' && <><input disabled={!canExecuteActions} value={controlledTarget} onChange={(event) => setControlledTarget(event.target.value)} placeholder="Nombre del director o aprobador" className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-slate-300 disabled:opacity-40" /><input disabled={!canExecuteActions} type="email" value={controlledApproverEmail} onChange={(event) => setControlledApproverEmail(event.target.value)} placeholder="Correo institucional del aprobador" className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-slate-300 disabled:opacity-40" /></>}
                {controlledAction === 'linkIncident' && <select value={controlledTarget} onChange={(event) => setControlledTarget(event.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-slate-300"><option value="">Selecciona un incidente</option>{majorIncidents.map((incident) => <option key={incident.id} value={incident.id}>{incident.id} · {incident.title}</option>)}</select>}
                <input value={controlledReason} onChange={(event) => setControlledReason(event.target.value)} placeholder="Motivo obligatorio para auditoría" className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-slate-300 sm:col-span-2" /></div>
              <div className={`rounded-2xl border p-4 text-xs ${previewReady ? 'border-blue-500/30 bg-blue-500/5 text-blue-200' : 'border-slate-800 bg-slate-950/50 text-slate-500'}`}><b>Vista previa</b><p className="mt-1">{controlledDescription()}</p>{previewReady && <p className="mt-2 text-[10px] font-semibold">Ningún cambio se ha aplicado todavía.</p>}</div>
              <div className="flex justify-end gap-2"><button onClick={() => setPreviewReady(true)} disabled={!canExecuteActions || !controlledReason.trim() || (['changePriority', 'reassignGroup', 'requestApproval', 'linkIncident'].includes(controlledAction) && !controlledTarget) || (controlledAction === 'requestApproval' && !controlledApproverEmail)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 disabled:opacity-40">Vista previa</button><button disabled={!canExecuteActions || !previewReady || !controlledReason.trim() || (['changePriority', 'reassignGroup', 'requestApproval', 'linkIncident'].includes(controlledAction) && !controlledTarget) || (controlledAction === 'requestApproval' && !controlledApproverEmail)} onClick={runControlledAction} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40">Confirmar acción</button></div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4"><h3 className="flex items-center gap-2 text-xs font-bold text-slate-200"><CalendarClock className="h-4 w-4 text-violet-400" /> Cierre operativo y solución definitiva</h3><p className="mt-1 text-[10px] text-slate-500">Selecciona cómo termina la atención de hoy. La opción elegida se registra en historial y auditoría.</p><div className="mt-4 grid gap-2 md:grid-cols-3">{[
                { key: 'day', title: 'Cerrado en jornada', description: 'Atendido correctamente durante el día.' },
                { key: 'followup', title: 'Seguimiento siguiente jornada', description: 'Continúa mañana sin marcar resolución definitiva.' },
                { key: 'resolved', title: 'Resuelto definitivamente', description: 'Solución final completada y confirmada.' },
              ].map((option) => <button disabled={!canExecuteActions} key={option.key} onClick={() => { setClosureMode(option.key as typeof closureMode); setClosurePreview(false); }} className={`rounded-xl border p-3 text-left disabled:opacity-40 ${closureMode === option.key ? 'border-violet-500/40 bg-violet-500/10' : 'border-slate-800 bg-slate-900'}`}><b className={`block text-[11px] ${closureMode === option.key ? 'text-violet-300' : 'text-slate-300'}`}>{option.title}</b><small className="mt-1 block text-[9px] leading-relaxed text-slate-500">{option.description}</small></button>)}</div><div className="mt-3 grid gap-3 sm:grid-cols-2"><textarea disabled={!canExecuteActions} value={closureReason} onChange={(event) => { setClosureReason(event.target.value); setClosurePreview(false); }} rows={3} placeholder={closureMode === 'followup' ? 'Qué queda pendiente y por qué...' : 'Confirmación o justificación del cierre...'} className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-xs text-slate-300 disabled:opacity-40" />{closureMode === 'followup' ? <input disabled={!canExecuteActions} type="date" value={followUpDate} onChange={(event) => { setFollowUpDate(event.target.value); setClosurePreview(false); }} className="h-fit rounded-xl border border-slate-700 bg-slate-900 p-2 text-xs text-slate-300 disabled:opacity-40" /> : <textarea disabled={!canExecuteActions} value={closureSolution} onChange={(event) => { setClosureSolution(event.target.value); setClosurePreview(false); }} rows={3} placeholder={closureMode === 'resolved' ? 'Solución definitiva obligatoria...' : 'Solución aplicada (opcional si ya está registrada)...'} className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-xs text-slate-300 disabled:opacity-40" />}</div>{closurePreview && <div className="mt-3 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 text-[10px] text-violet-200"><b>Vista previa del cierre</b><p className="mt-1">{closureDescription()}</p><p className="mt-1 text-violet-300">Ningún cambio se ha aplicado todavía.</p></div>}<div className="mt-3 flex justify-end gap-2"><button disabled={!canExecuteActions || !closureReason.trim() || (closureMode === 'resolved' && !closureSolution.trim())} onClick={() => setClosurePreview(true)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 disabled:opacity-40"><Eye className="mr-1 inline h-3.5 w-3.5" /> Vista previa</button><button disabled={!canExecuteActions || !closurePreview || !closureReason.trim() || (closureMode === 'resolved' && !closureSolution.trim())} onClick={runClosure} className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"><CircleCheckBig className="mr-1 inline h-3.5 w-3.5" /> Confirmar cierre</button></div></div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4"><h3 className="mb-3 text-xs font-bold text-slate-200">Auditoría de acciones</h3><div className="space-y-2">{ticket.history.slice(0, 8).map((entry) => <div key={entry.id} className="grid grid-cols-[120px_1fr] gap-3 text-[10px]"><span className="text-slate-600">{entry.timestamp}</span><span className="text-slate-300"><b>{entry.user}</b> · {entry.action}</span></div>)}</div></div>
            </div>
          )}

          {activeTab === 'validations' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold text-white">
                  Validaciones Realizadas Antes y Durante la Atención
                </h3>
                <p className="text-[11px] text-slate-400">
                  Registra todas las comprobaciones ejecutadas (ej. conectividad, ping, reinicio, reemplazo de cable, validación de software).
                </p>
              </div>

              {/* Add Validation Form */}
              {canEditTechnicalWork ? <form onSubmit={handleAddValidation} className="flex gap-2">
                <input
                  type="text"
                  value={newValidation}
                  onChange={(e) => setNewValidation(e.target.value)}
                  placeholder="Ej: Se realizó ping continuo a la IP 192.168.20.14 respondiendo 1ms sin pérdidas..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition"
                >
                  <Plus className="h-4 w-4" />
                  <span>Agregar</span>
                </button>
              </form> : <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-[10px] text-amber-300">Solo el técnico asignado puede registrar validaciones; durante una aprobación pendiente el ticket permanece bloqueado.</div>}

              {/* Validations Checklist */}
              <div className="space-y-2">
                {ticket.validationsPerformed.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    Aún no se han registrado validaciones para este caso.
                  </div>
                ) : (
                  ticket.validationsPerformed.map((val, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-3 text-xs text-slate-200"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                      <span className="leading-relaxed">{val}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold text-white">
                  Línea de Tiempo y Auditoría de Cambios
                </h3>
                <p className="text-[11px] text-slate-400">
                  Registro inmutable de quién cambió el estado, reasignó o modificó este requerimiento.
                </p>
              </div>

              <div className="relative border-l border-slate-800 ml-4 space-y-4">
                {ticket.history.map((h) => (
                  <div key={h.id} className="relative pl-6">
                    <span className="absolute -left-1.5 top-1.5 h-3 w-3 rounded-full border-2 border-slate-900 bg-blue-500"></span>
                    <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                        <span className="font-semibold text-slate-300">{h.user}</span>
                        <span>{h.timestamp}</span>
                      </div>
                      <div className="text-xs font-medium text-slate-200">{h.action}</div>
                      {h.previousValue && h.newValue && (
                        <div className="mt-1 text-[11px] text-slate-400 font-mono">
                          <span className="line-through text-rose-400/80">{h.previousValue}</span>
                          {' → '}
                          <span className="text-emerald-400">{h.newValue}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/70 px-6 py-3">
          <div>
            {saveError && <p role="alert" className="max-w-md text-xs text-rose-400">{saveError}</p>}
            {saveSuccess && (
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Cambios guardados correctamente
              </span>
            )}
          </div>

              <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700 transition"
            >
              Cerrar
            </button>
            {canEditTechnicalWork && <button
              onClick={handleSaveChanges}
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition"
            >
              {isTechnician && solution.trim() && solution.trim() !== ticket.solutionApplied.trim() ? 'Enviar solución a revisión' : 'Guardar Cambios'}
            </button>}
          </div>
        </div>
      </div>
      {selectedAttachment && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setSelectedAttachment(null)}>
          <div className="w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="min-w-0"><h3 className="truncate text-sm font-bold text-white">{selectedAttachment.name}</h3><p className="mt-1 text-[10px] text-slate-500">{selectedAttachment.type || 'Archivo'} · {selectedAttachment.size}</p></div>
              <div className="flex items-center gap-2">
                {selectedAttachment.url && selectedAttachment.type.startsWith('image/') && <>
                  <button onClick={() => setAttachmentZoom((value) => Math.max(0.5, Number((value - 0.25).toFixed(2))))} disabled={attachmentZoom <= 0.5} className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-40" title="Reducir imagen"><ZoomOut className="h-4 w-4" /></button>
                  <button onClick={() => setAttachmentZoom(1)} className="rounded-xl border border-slate-700 px-2 py-2 text-[10px] text-slate-300 hover:bg-slate-800" title="Restablecer tamaño">{Math.round(attachmentZoom * 100)}%</button>
                  <button onClick={() => setAttachmentZoom((value) => Math.min(3, Number((value + 0.25).toFixed(2))))} disabled={attachmentZoom >= 3} className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-40" title="Ampliar imagen"><ZoomIn className="h-4 w-4" /></button>
                </>}
                {selectedAttachment.url && <a href={selectedAttachment.url} download={selectedAttachment.name} className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800" title="Descargar archivo"><Download className="h-4 w-4" /></a>}
                <button onClick={() => setSelectedAttachment(null)} className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800" title="Cerrar visor"><X className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="flex min-h-[360px] max-h-[72vh] items-center justify-center overflow-auto bg-slate-950 p-6">
              {selectedAttachment.url && selectedAttachment.type.startsWith('image/') ? <img src={selectedAttachment.url} alt={selectedAttachment.name} style={{ transform: `scale(${attachmentZoom})`, transformOrigin: 'center' }} className="max-h-[62vh] max-w-full rounded-xl object-contain transition-transform" /> : selectedAttachment.url && selectedAttachment.type === 'application/pdf' ? <iframe sandbox="allow-downloads" referrerPolicy="no-referrer" src={selectedAttachment.url} title={selectedAttachment.name} className="h-[65vh] w-full rounded-xl bg-white" /> : <div className="max-w-md text-center"><FileImage className="mx-auto h-14 w-14 text-blue-400" /><p className="mt-4 text-sm font-semibold text-slate-200">Contenido no disponible</p><p className="mt-2 text-xs leading-relaxed text-slate-500">El adjunto está asociado a {ticket.id} y conserva nombre, tipo y tamaño, pero el contenido binario no está disponible en esta sesión. Los archivos nuevos sí pueden visualizarse aquí antes y después del envío.</p></div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

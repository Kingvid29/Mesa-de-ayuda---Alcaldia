import React, { useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowRight, BrainCircuit, Check, CheckCircle2, ChevronRight,
  Clock3, Copy, FileSearch, Lightbulb, Mail, MapPin, MessageSquareText,
  Network, ShieldCheck, Sparkles, TicketCheck, Truck, UserCheck,
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { AIEngineSettings, analyzeSupportEmail, DEFAULT_AI_ENGINE_SETTINGS } from '../../lib/aiEngine';

const SETTINGS_KEY = 'helpdesk_v1_ai_engine_settings';

function readSettings(): AIEngineSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved ? { ...DEFAULT_AI_ENGINE_SETTINGS, ...JSON.parse(saved) } : DEFAULT_AI_ENGINE_SETTINGS;
  } catch {
    return DEFAULT_AI_ENGINE_SETTINGS;
  }
}

const featureLabels: Array<{ key: keyof AIEngineSettings; label: string; description: string; guarded?: boolean }> = [
  { key: 'classifyTickets', label: 'Clasificar tickets', description: 'Categoría y servicio sugeridos' },
  { key: 'detectLocation', label: 'Detectar ubicación', description: 'Relaciona la sede y su mapa' },
  { key: 'detectVisits', label: 'Detectar salidas', description: 'Distingue atención remota y presencial' },
  { key: 'calculatePriority', label: 'Calcular prioridad', description: 'Evalúa impacto y urgencia' },
  { key: 'detectDuplicates', label: 'Detectar duplicados', description: 'Agrupa casos similares por sede' },
  { key: 'suggestReplies', label: 'Sugerir respuestas', description: 'Prepara borradores para revisión' },
  { key: 'suggestSolutions', label: 'Sugerir soluciones', description: 'Consulta la base de conocimiento' },
  { key: 'suggestTechnician', label: 'Sugerir técnico', description: 'Considera especialidad y carga' },
  { key: 'autoAssign', label: 'Asignar automáticamente', description: 'Requiere madurez y supervisión', guarded: true },
  { key: 'autoClose', label: 'Cerrar automáticamente', description: 'Bloqueado durante la fase copiloto', guarded: true },
];

export const AIEngineView: React.FC = () => {
  const {
    emails, tickets, technicians, locations, articles, currentUser,
    convertEmailToTicket, assignTechnician, setSelectedTicketId, setActiveTab,
  } = useHelpDesk();
  const [settings, setSettings] = useState<AIEngineSettings>(readSettings);
  const [selectedEmailId, setSelectedEmailId] = useState(() => emails.find((email) => !email.processed)?.id || emails[0]?.id || '');
  const [notice, setNotice] = useState('');
  const [draftReady, setDraftReady] = useState(false);

  const selectedEmail = emails.find((email) => email.id === selectedEmailId) || emails[0];
  const analysis = useMemo(
    () => selectedEmail ? analyzeSupportEmail(selectedEmail, tickets, technicians, locations, articles) : null,
    [selectedEmail, tickets, technicians, locations, articles],
  );
  const pendingEmails = emails.filter((email) => !email.processed);
  const visitSuggestions = emails.filter((email) => !email.processed && email.aiAnalysis?.requiresExternalVisit).length;
  const duplicateSignals = pendingEmails.filter((email) => analyzeSupportEmail(email, tickets, technicians, locations, articles).duplicateTickets.length > 0).length;
  const currentTechnician = technicians.find((technician) => technician.email.toLowerCase() === currentUser.email.toLowerCase());
  const assignee = currentUser.role === 'Técnico' && currentTechnician ? currentTechnician : analysis?.recommendedTechnician;

  const setFeature = (key: keyof AIEngineSettings, enabled: boolean) => {
    if (currentUser.role !== 'Administrador' || key === 'autoClose') return;
    const next = { ...settings, [key]: enabled };
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    setNotice('Configuración guardada en este navegador.');
  };

  const acceptSuggestion = () => {
    if (!selectedEmail || !analysis) return;
    if (selectedEmail.processed) {
      const existing = tickets.find((ticket) => ticket.id === selectedEmail.matchedTicketId);
      if (existing && !existing.assignedTechnicianId && assignee) assignTechnician(existing.id, assignee.id);
      if (existing) setSelectedTicketId(existing.id);
      return;
    }
    const ticket = convertEmailToTicket(selectedEmail.id, assignee?.id);
    setNotice(`Sugerencia aceptada: ${ticket.id} creado${assignee ? ` y asignado a ${assignee.name}` : ''}.`);
    setSelectedTicketId(ticket.id);
  };

  const prepareDraft = () => {
    setDraftReady(true);
    setNotice('Borrador preparado. Debe revisarse antes de enviarlo al usuario.');
  };

  if (!selectedEmail || !analysis) return <div className="p-8 text-sm text-slate-400">No hay correos disponibles para analizar.</div>;

  const confidence = Math.round(analysis.confidence * 100);
  const replyDraft = analysis.missingFields.length
    ? analysis.clarificationDraft
    : `Hola ${selectedEmail.fromName},\n\nRecibimos su solicitud “${selectedEmail.subject}”. Fue registrada como ${analysis.category}, con prioridad ${analysis.priority}. ${analysis.requiresExternalVisit ? 'La mesa de ayuda revisará la salida técnica sugerida.' : 'Iniciaremos las validaciones remotas.'}\n\nLe mantendremos informado por este mismo hilo.`;

  return (
    <div className="space-y-6 p-4 lg:p-8">
      <section className="overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 shadow-xl">
        <div className="flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-indigo-500/15 p-3 text-indigo-300"><BrainCircuit className="h-7 w-7" /></div>
            <div>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-300"><span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" /> Copiloto operativo activo</div>
              <h1 className="mt-1 text-2xl font-bold text-white">Motor de IA</h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">Del correo al ticket: extrae, clasifica, detecta salidas y duplicados, recomienda técnico y prepara la respuesta con aprobación humana.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              [pendingEmails.length, 'Por revisar'], [visitSuggestions, 'Salidas IA'], [duplicateSignals, 'Coincidencias'], [confidence + '%', 'Confianza'],
            ].map(([value, label]) => <div key={label} className="min-w-[88px] rounded-2xl border border-slate-700/70 bg-slate-950/50 px-2 py-2 text-center"><div className="text-lg font-bold text-white">{value}</div><div className="text-[8px] leading-tight uppercase tracking-wider text-slate-500">{label}</div></div>)}
          </div>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-800/80 bg-slate-950/35 px-6 py-3">
          {[
            ['Correo', Mail], ['Extraer', FileSearch], ['Clasificar', Sparkles], ['Decidir salida', Truck], ['Asignar', UserCheck], ['Resolver', TicketCheck],
          ].map(([label, Icon], index) => <React.Fragment key={String(label)}><div className="flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-slate-300"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-300"><Icon className="h-3.5 w-3.5" /></span>{String(label)}</div>{index < 5 && <ArrowRight className="h-3 w-3 shrink-0 text-slate-700" />}</React.Fragment>)}
        </div>
      </section>

      {notice && <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"><span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" />{notice}</span><button onClick={() => setNotice('')} aria-label="Cerrar aviso" className="text-emerald-300">×</button></div>}

      <div className="grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(520px,1fr)_330px]">
        <section className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/80 shadow-xl">
          <header className="border-b border-slate-800 px-4 py-3"><h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Cola de revisión</h2><p className="mt-1 text-[10px] text-slate-500">{pendingEmails.length} correos pendientes</p></header>
          <div className="max-h-[720px] overflow-y-auto">
            {emails.map((email) => {
              const itemAnalysis = analyzeSupportEmail(email, tickets, technicians, locations, articles);
              const active = email.id === selectedEmail.id;
              return <button key={email.id} onClick={() => { setSelectedEmailId(email.id); setDraftReady(false); }} className={`w-full border-b border-slate-800/70 p-4 text-left transition ${active ? 'bg-indigo-500/10 shadow-[inset_3px_0_0_#6366f1]' : 'hover:bg-slate-800/50'}`}>
                <div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-semibold text-slate-200">{email.fromName}</span><span className={`rounded-full px-2 py-0.5 text-[9px] ${email.processed ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'}`}>{email.processed ? 'Procesado' : 'Pendiente'}</span></div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{email.subject}</p>
                <div className="mt-2 flex flex-wrap gap-1.5"><span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">{itemAnalysis.category}</span>{itemAnalysis.requiresExternalVisit && <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] text-amber-300">Salida</span>}{itemAnalysis.duplicateTickets.length > 0 && <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-[9px] text-rose-300">{itemAnalysis.duplicateTickets.length} similar(es)</span>}</div>
              </button>;
            })}
          </div>
        </section>

        <div className="space-y-5">
          <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-indigo-300"><Sparkles className="h-3.5 w-3.5" /> Análisis listo · {confidence}%</div><h2 className="mt-1 text-lg font-bold text-white">{selectedEmail.subject}</h2><p className="mt-1 text-xs text-slate-500">{selectedEmail.fromName} · {selectedEmail.fromEmail}</p></div>
              <span className={`self-start rounded-full px-3 py-1 text-[10px] font-bold ${analysis.priority === 'Alta' || analysis.priority === 'Crítica' ? 'bg-rose-500/15 text-rose-300' : 'bg-amber-500/15 text-amber-300'}`}>Prioridad {analysis.priority}</span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {[
                ['Solicitante', selectedEmail.aiAnalysis?.extractedApplicant || selectedEmail.fromName],
                ['Colaborador', selectedEmail.aiAnalysis?.extractedCollaborator || 'Por confirmar'],
                ['Extensión', selectedEmail.aiAnalysis?.extractedExtension || 'Por confirmar'],
                ['Ubicación', settings.detectLocation ? analysis.locationName : 'Detección desactivada'],
                ['Área', selectedEmail.aiAnalysis?.extractedDepartment || 'Por confirmar'],
                ['Categoría', settings.classifyTickets ? `${analysis.category} · ${analysis.service}` : 'Clasificación desactivada'],
              ].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-800 bg-slate-950/45 p-3"><div className="text-[9px] font-bold uppercase tracking-wider text-slate-600">{label}</div><div className="mt-1 text-xs font-semibold text-slate-200">{value}</div></div>)}
            </div>

            <div className={`mt-4 rounded-2xl border p-4 ${analysis.requiresExternalVisit ? 'border-amber-500/25 bg-amber-500/8' : 'border-emerald-500/25 bg-emerald-500/8'}`}>
              <div className="flex items-start gap-3">{analysis.requiresExternalVisit ? <Truck className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />}<div><div className={`text-xs font-bold ${analysis.requiresExternalVisit ? 'text-amber-300' : 'text-emerald-300'}`}>{analysis.requiresExternalVisit ? 'Requiere salida técnica' : 'Atención remota recomendada'}</div><p className="mt-1 text-[11px] leading-relaxed text-slate-400">{analysis.visitReason}</p>{analysis.locationId && <button onClick={() => setActiveTab('locations')} className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-blue-400 hover:text-blue-300"><MapPin className="h-3 w-3" /> Ver sede en el mapa</button>}</div></div>
            </div>

            {analysis.missingFields.length > 0 && <div className="mt-4 rounded-2xl border border-violet-500/25 bg-violet-500/8 p-4"><div className="flex items-center gap-2 text-xs font-bold text-violet-300"><MessageSquareText className="h-4 w-4" /> Información incompleta</div><p className="mt-1 text-[11px] text-slate-400">Falta: {analysis.missingFields.join(', ')}.</p><button onClick={prepareDraft} className="mt-3 rounded-xl bg-violet-600 px-3 py-2 text-[10px] font-semibold text-white hover:bg-violet-500">Preparar preguntas al usuario</button></div>}

            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-indigo-500/25 bg-indigo-500/8 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3"><div className="rounded-xl bg-indigo-500/15 p-2 text-indigo-300"><UserCheck className="h-5 w-5" /></div><div><div className="text-[10px] text-slate-500">Técnico recomendado</div><div className="text-sm font-bold text-white">{assignee?.name || 'Pendiente de disponibilidad'}</div><div className="text-[10px] text-slate-500">{assignee ? `${assignee.status} · ${assignee.activeTicketsCount} tickets activos · ${assignee.pendingVisitsCount} salidas` : 'Sin coincidencia de especialidad'}</div></div></div>
              <button onClick={acceptSuggestion} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-900/30 hover:bg-indigo-500"><Check className="h-4 w-4" />{currentUser.role === 'Técnico' && currentTechnician ? 'Aceptar y asignarme' : 'Aceptar sugerencia'}</button>
            </div>
          </section>

          {(analysis.duplicateTickets.length > 0 || analysis.recurrenceCount >= 3) && <section className="rounded-3xl border border-rose-500/25 bg-gradient-to-br from-rose-950/25 to-slate-900 p-5 shadow-xl"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" /><div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-rose-200">{analysis.isMassIncidentCandidate ? 'Posible incidente masivo' : 'Posible problema recurrente o duplicado'}</h3><p className="mt-1 text-[11px] text-slate-400">{analysis.duplicateTickets.length} ticket(s) abierto(s) similar(es) y {analysis.recurrenceCount} incidencia(s) en 90 días para esta sede/categoría.</p><div className="mt-3 space-y-2">{analysis.duplicateTickets.map((ticket) => <button key={ticket.id} onClick={() => setSelectedTicketId(ticket.id)} className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/45 px-3 py-2 text-left"><span className="truncate text-[11px] text-slate-300"><b className="text-rose-300">{ticket.id}</b> · {ticket.subject}</span><ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-600" /></button>)}</div></div></div></section>}

          {(analysis.relatedArticle || draftReady) && <section className="grid gap-4 md:grid-cols-2">
            {analysis.relatedArticle && <div className="rounded-3xl border border-cyan-500/20 bg-slate-900/80 p-5"><div className="flex items-center gap-2 text-xs font-bold text-cyan-300"><Lightbulb className="h-4 w-4" /> Solución sugerida</div><h3 className="mt-3 text-sm font-semibold text-white">{analysis.relatedArticle.title}</h3><p className="mt-1 text-[11px] leading-relaxed text-slate-400">{analysis.relatedArticle.summary}</p><button onClick={() => setActiveTab('knowledge')} className="mt-3 text-[10px] font-semibold text-cyan-400">Abrir base de conocimiento →</button></div>}
            {draftReady && <div className="rounded-3xl border border-violet-500/20 bg-slate-900/80 p-5"><div className="flex items-center gap-2 text-xs font-bold text-violet-300"><Copy className="h-4 w-4" /> Respuesta para revisar</div><pre className="mt-3 whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-slate-300">{replyDraft}</pre></div>}
          </section>}
        </div>

        <aside className="space-y-5 xl:col-span-2 2xl:col-span-1">
          <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-indigo-400" /><h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Autonomía del motor</h2></div>
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Fase copiloto: analiza y recomienda; las decisiones sensibles quedan en manos del equipo. {currentUser.role === 'Administrador' ? 'Puedes ajustar las funciones activas.' : 'Solo el Administrador puede cambiar esta configuración.'}</p>
            <div className="mt-4 space-y-2">{featureLabels.map((feature) => <label key={feature.key} className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${feature.guarded ? 'border-slate-800 bg-slate-950/35' : 'border-slate-800 bg-slate-950/55'}`}><span><span className="block text-[11px] font-semibold text-slate-300">{feature.label}</span><span className="mt-0.5 block text-[9px] leading-relaxed text-slate-600">{feature.description}</span></span><input type="checkbox" checked={settings[feature.key]} disabled={currentUser.role !== 'Administrador' || feature.key === 'autoClose'} onChange={(event) => setFeature(feature.key, event.target.checked)} className="mt-0.5 h-4 w-4 accent-indigo-500" /></label>)}</div>
          </section>

          <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300"><Network className="h-4 w-4 text-blue-400" /> Decisión explicable</div>
            <div className="mt-4 space-y-3">
              {[
                [analysis.requiresExternalVisit ? 'Salida sugerida' : 'Atención remota', analysis.visitReason, analysis.requiresExternalVisit ? Truck : Clock3],
                [`Prioridad ${analysis.priority}`, 'Calculada por impacto, urgencia y continuidad del servicio.', AlertTriangle],
                [`${analysis.duplicateTickets.length} coincidencia(s)`, 'Comparación por sede, categoría y términos significativos.', FileSearch],
              ].map(([title, detail, Icon]) => <div key={String(title)} className="flex gap-2.5"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-400"><Icon className="h-3.5 w-3.5" /></span><div><div className="text-[10px] font-semibold text-slate-300">{String(title)}</div><p className="mt-0.5 text-[9px] leading-relaxed text-slate-600">{String(detail)}</p></div></div>)}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

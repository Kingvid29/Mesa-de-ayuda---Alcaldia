import React, { useState } from 'react';
import { 
  Mail, 
  RefreshCw, 
  Sparkles, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  ExternalLink, 
  User, 
  Building, 
  Truck, 
  Tag,
  AlertCircle
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { EmailMessage } from '../../types';
import { EmailAutomationSimulator } from './EmailAutomationSimulator';

export const EmailInboxView: React.FC = () => {
  const { 
    emails, 
    syncOutlookEmails, 
    convertEmailToTicket, 
    setSelectedTicketId 
  } = useHelpDesk();

  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(emails[0]?.id || null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const selectedEmail = emails.find((e) => e.id === selectedEmailId) || emails[0];

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const res = await syncOutlookEmails();
      setSyncMessage(`Sincronización exitosa: ${res.newCount} nuevo(s) correo(s) detectado(s).`);
      setTimeout(() => setSyncMessage(null), 4000);
    } catch {
      setSyncMessage('Error de conexión con Microsoft Graph API');
      setTimeout(() => setSyncMessage(null), 3000);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConvert = (emailId: string) => {
    const ticket = convertEmailToTicket(emailId);
    setSelectedTicketId(ticket.id);
  };

  return (
    <div className="space-y-6 p-4 lg:p-8">
      {/* Top Banner */}
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950/40 p-6 shadow-xl lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs uppercase tracking-wider">
            <Mail className="h-4 w-4" />
            <span>Microsoft Graph API • Buzón de Soporte M365</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Buzón de Entrada: soporte.ti@empresa.com
          </h1>
          <p className="mt-1 text-xs text-slate-400 max-w-2xl">
            Monitoreo continuo de mensajes entrantes, agrupación inteligente de hilos (threads) para evitar tickets duplicados y extracción con IA.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSync}
            disabled={isSyncing}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Sincronizando M365...' : 'Sincronizar Buzón'}</span>
          </button>
        </div>
      </div>

      <EmailAutomationSimulator />

      {syncMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 animate-fadeIn">
          <CheckCircle2 className="h-4 w-4" />
          <span>{syncMessage}</span>
        </div>
      )}

      {/* Main split view: Email List (Left) and AI Extraction Details (Right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Email list (5 cols) */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-800 bg-slate-900/80 shadow-xl overflow-hidden flex flex-col h-[650px]">
          <div className="border-b border-slate-800 bg-slate-950/70 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Mensajes Entrantes ({emails.length})
            </span>
            <span className="text-[11px] text-slate-500">
              {emails.filter((e) => !e.processed).length} sin procesar
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {emails.map((email) => {
              const isSelected = selectedEmail?.id === email.id;
              return (
                <div
                  key={email.id}
                  onClick={() => setSelectedEmailId(email.id)}
                  className={`cursor-pointer p-4 transition ${
                    isSelected
                      ? 'bg-blue-950/30 border-l-4 border-blue-500'
                      : 'hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-200 truncate max-w-[180px]">
                      {email.fromName}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(email.receivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <h4 className="text-xs font-medium text-slate-300 truncate mb-1">
                    {email.subject}
                  </h4>

                  <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                    {email.body}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between">
                    {email.processed ? (
                      <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-semibold">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Ticket Creado ({email.matchedTicketId})</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] text-amber-400 font-semibold">
                        <Clock className="h-3 w-3" />
                        <span>Pendiente de Conversión</span>
                      </span>
                    )}

                    {email.aiAnalysis?.requiresExternalVisit && (
                      <span className="flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300">
                        <Truck className="h-2.5 w-2.5" />
                        <span>IA: Visita</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Email & AI Extraction Preview (7 cols) */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-800 bg-slate-900/80 shadow-xl overflow-hidden flex flex-col h-[650px]">
          {selectedEmail ? (
            <div className="flex flex-col h-full">
              {/* Header */}
              <div className="border-b border-slate-800 bg-slate-950/70 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white leading-snug">
                    {selectedEmail.subject}
                  </h3>
                  <div className="text-xs text-slate-400 mt-1">
                    De: <strong className="text-slate-200">{selectedEmail.fromName}</strong> ({selectedEmail.fromEmail})
                  </div>
                </div>

                {!selectedEmail.processed ? (
                  <button
                    onClick={() => handleConvert(selectedEmail.id)}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-500 transition self-start sm:self-auto"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>Convertir a Ticket</span>
                  </button>
                ) : (
                  <button
                    onClick={() => selectedEmail.matchedTicketId && setSelectedTicketId(selectedEmail.matchedTicketId)}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-blue-400 hover:bg-slate-700 transition"
                  >
                    <span>Ver Ticket {selectedEmail.matchedTicketId}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* AI Extraction Card */}
                {selectedEmail.aiAnalysis && (
                  <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/40 via-slate-900 to-slate-950 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-300 mb-3">
                      <Sparkles className="h-4 w-4 text-indigo-400" />
                      <span>Extracción Automática por Inteligencia Artificial (Microsoft 365)</span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="space-y-1.5">
                        <div>
                          <span className="text-slate-500">Solicitante Detectado:</span>{' '}
                          <span className="font-semibold text-slate-200">
                            {selectedEmail.aiAnalysis.extractedApplicant}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">Colaborador Afectado:</span>{' '}
                          <span className="font-semibold text-slate-200">
                            {selectedEmail.aiAnalysis.extractedCollaborator}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">Extensión:</span>{' '}
                          <span className="font-semibold text-slate-200">
                            {selectedEmail.aiAnalysis.extractedExtension}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div>
                          <span className="text-slate-500">Ubicación / Sede:</span>{' '}
                          <span className="font-semibold text-slate-200">
                            {selectedEmail.aiAnalysis.extractedLocation}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">Departamento:</span>{' '}
                          <span className="font-semibold text-slate-200">
                            {selectedEmail.aiAnalysis.extractedDepartment}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">Categoría / Servicio:</span>{' '}
                          <span className="font-semibold text-blue-300">
                            {selectedEmail.aiAnalysis.probableCategory} • {selectedEmail.aiAnalysis.probableService}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* AI Visit Detection Flag */}
                    <div className="mt-3 pt-3 border-t border-indigo-500/20">
                      {selectedEmail.aiAnalysis.requiresExternalVisit ? (
                        <div className="flex items-start gap-2 text-xs text-amber-300">
                          <Truck className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <strong>Requiere Salida Técnica en Sitio:</strong>{' '}
                            <span className="text-amber-200/90 font-normal">
                              {selectedEmail.aiAnalysis.aiVisitReason}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-emerald-300">
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          <span>Atención remota factible (no requiere herramientas en sitio).</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Email Body text */}
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                    Cuerpo del Mensaje Original (MIME / HTML)
                  </label>
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed font-sans">
                    {selectedEmail.body}
                  </div>
                </div>

                {/* Thread info */}
                <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3 text-[11px] text-slate-400 flex items-center justify-between">
                  <span>ID de Conversación Graph API: <code className="text-slate-300">{selectedEmail.conversationId}</code></span>
                  <span>Evita duplicados agrupando respuestas</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-slate-500 text-xs">
              Selecciona un correo de la lista para ver el análisis de IA.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

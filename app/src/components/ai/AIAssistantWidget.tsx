import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  X, 
  Send, 
  Bot, 
  User, 
  HelpCircle, 
  CheckCircle2, 
  Truck, 
  RefreshCw, 
  CornerDownLeft,
  ChevronDown
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { useOperations } from '../../context/OperationsContext';
import { isDefinitivelyResolved } from '../../lib/ticketPolicy';
import { operationalSummary } from '../../lib/metrics';

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  source?: string;
}

export const AIAssistantWidget: React.FC = () => {
  const { 
    isAIAssistantOpen, 
    setIsAIAssistantOpen, 
    tickets, 
    externalVisits, 
    technicians, 
    currentUser,
    setSelectedTicketId 
  } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const sending = useRef(false);
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => () => requestRef.current?.abort(), []);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-1',
      sender: 'ai',
      text: `Hola ${currentUser.name}. Soy el Asistente de IA de Mesa de Ayuda TI. Puedo ayudarte a buscar tickets, explicar procedimientos técnicos (como impresoras Zebra o credenciales de Outlook), verificar salidas de mañana o sugerir si un caso requiere traslado en sitio.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const quickPrompts = [
    '¿Qué salidas técnicas hay programadas?',
    '¿Cómo resuelvo Outlook pidiendo contraseña?',
    'Procedimiento para calibrar impresora Zebra',
    'Tickets urgentes sin técnico asignado',
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isAIAssistantOpen) {
      scrollToBottom();
    }
  }, [messages, isAIAssistantOpen]);

  const handleSend = async (userText: string) => {
    if (!userText.trim() || sending.current) return;
    sending.current = true;
    const controller = new AbortController();
    requestRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 30000);

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Build real system context for Gemini
      const context = {
        openTicketsCount: visibleTickets.filter((t) => !isDefinitivelyResolved(t)).length,
        operationalSummary: operationalSummary(visibleTickets),
        ticketsSnippet: visibleTickets.slice(0, 40).map((t) => ({
          id: t.id,
          subject: t.subject,
          status: t.status,
          priority: t.priority,
          location: t.locationName,
          tech: t.assignedTechnicianName,
          solutionApproval: t.approval?.kind === 'solution' ? t.approval.status : null,
          followUp: t.followUp,
          definitive: isDefinitivelyResolved(t),
        })),
        pendingVisits: externalVisits.filter((v) => !['Resuelta', 'Cancelada'].includes(v.status) && visibleTickets.some(t => t.id === v.ticketId)).map((v) => ({
          id: v.id,
          ticketId: v.ticketId,
          location: v.locationName,
          scheduledDate: v.scheduledDate,
          scheduledTime: v.scheduledTime,
          tech: v.assignedTechnicianName,
          status: v.status,
        })),
        technicians: technicians.map((t) => ({
          name: t.name,
          status: t.status,
          activeTickets: t.activeTicketsCount,
        })),
      };

      const res = await fetch('/api/ai/assistant', {
        signal: controller.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          context,
          history: messages.slice(-4),
        }),
      });

      if (!res.ok) throw new Error('No se pudo consultar el asistente');
      const data = await res.json();
      const aiReply: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: data.reply || 'No se pudo generar la respuesta.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        source: data.source,
      };

      setMessages((prev) => [...prev, aiReply]);
    } catch {
      const fallbackReply: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: 'Lo siento, ocurrió un error de comunicación con el motor de IA. Puedes consultar el catálogo de conocimiento en la barra lateral.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, fallbackReply]);
    } finally {
      window.clearTimeout(timeout);
      sending.current = false;
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating launcher trigger button */}
      <button
        id="btn-ai-assistant-toggle"
        onClick={() => setIsAIAssistantOpen(!isAIAssistantOpen)}
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-600 text-white shadow-2xl shadow-indigo-500/40 hover:scale-105 active:scale-95 transition-all duration-200"
        title="Abrir Asistente de IA de Mesa de Ayuda"
      >
        <Sparkles className="h-6 w-6 animate-pulse" />
      </button>

      {/* Floating panel drawer */}
      {isAIAssistantOpen && (
        <div role="dialog" aria-label="Asistente de IA TI" className="fixed bottom-20 right-5 z-50 flex h-[580px] max-h-[calc(100dvh-100px)] w-96 max-w-[calc(100vw-40px)] flex-col rounded-3xl border border-indigo-500/30 bg-slate-900/95 shadow-2xl backdrop-blur-2xl overflow-hidden">
          {/* Topbar */}
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/40">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>Asistente de IA TI</span>
                  <span className="rounded bg-indigo-500/20 px-1 py-0.2 text-[9px] font-mono text-indigo-300">
                    Asistente TI
                  </span>
                </div>
                <div className="text-[10px] text-slate-400">
                  Exclusivo para Técnicos y Mesa de Ayuda
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsAIAssistantOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Prompts */}
          <div className="border-b border-slate-800/80 bg-slate-950/40 p-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {quickPrompts.map((q, i) => (
              <button
                key={i}
                onClick={() => handleSend(q)}
                className="whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] text-slate-300 hover:border-indigo-500/50 hover:text-indigo-200 transition shrink-0"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Messages list */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.sender === 'ai' && (
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 shrink-0 mt-0.5">
                    <Sparkles className="h-3 w-3" />
                  </div>
                )}

                <div
                  className={`rounded-2xl p-3 max-w-[85%] leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-br-none'
                      : 'bg-slate-950 border border-slate-800/90 text-slate-200 rounded-bl-none'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  <div className="mt-1 flex items-center justify-end gap-1.5 text-[9px] opacity-60 font-mono">
                    <span>{m.timestamp}</span>
                    {m.source && <span>• {m.source}</span>}
                  </div>
                </div>

                {m.sender === 'user' && (
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-600 text-[10px] font-bold text-white shrink-0 mt-0.5">
                    {currentUser.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-indigo-300">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Analizando contexto de Help Desk...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="border-t border-slate-800 bg-slate-950/80 p-3"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pregunta sobre un caso, procedimiento, o salida..."
                className="flex-1 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-500 disabled:opacity-40 transition"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="text-[10px] text-slate-500 text-center mt-1">
              Las respuestas son sugerencias técnicas. Confirma siempre antes de aplicar cambios.
            </div>
          </form>
        </div>
      )}
    </>
  );
};

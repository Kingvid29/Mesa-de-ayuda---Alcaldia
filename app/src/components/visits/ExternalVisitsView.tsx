import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  ListChecks,
  Maximize2,
  Minimize2,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import type { ExternalVisit } from '../../types';
import { LinkedVisitsView } from './LinkedVisitsView';

type VisitsSection = 'operations' | 'linked';

export const ExternalVisitsView: React.FC = () => {
  const { tickets, externalVisits, technicians, emails, setSelectedTicketId, setIsNewTicketOpen } = useHelpDesk();
  const [section, setSection] = useState<VisitsSection>('operations');
  const [frameKey, setFrameKey] = useState(0);
  const [frameReady, setFrameReady] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => document.body.classList.contains('helpdesk-light') ? 'light' : 'dark');
  const frameRef = useRef<HTMLIFrameElement>(null);

  const operationalSnapshot = useMemo(() => {
    const visitByTicket = new Map<string, ExternalVisit>(externalVisits.map((visit) => [visit.ticketId, visit]));
    const relevantTickets = tickets.filter((ticket) => (
      ticket.requiresExternalVisit
      || ticket.possibleExternalVisit
      || Boolean(ticket.externalVisitId)
      || visitByTicket.has(ticket.id)
    ));

    const toOperationalStatus = (ticket: (typeof tickets)[number]) => {
      const visit = visitByTicket.get(ticket.id);
      if (ticket.status === 'Vencido' || ticket.slaStatus === 'Vencido') return 'urgent';
      if (visit?.status === 'No resuelta') return 'resource';
      if (visit?.status === 'En sitio' || visit?.status === 'En atención') return 'onsite';
      if (['Pendiente', 'Programada', 'Técnico asignado', 'En camino', 'Reprogramada'].includes(visit?.status || '')) return 'scheduled';
      if (ticket.status === 'Cerrado' || ticket.status === 'Resuelto' || visit?.status === 'Resuelta') return 'resolved';
      if (ticket.status === 'Seguimiento' || ticket.status === 'En Espera') return 'resource';
      return ticket.priority === 'Crítica' ? 'urgent' : 'pending';
    };

    return {
      generatedAt: new Date().toISOString(),
      tickets: relevantTickets.map((ticket) => {
        const visit = visitByTicket.get(ticket.id);
        return {
          id: ticket.id,
          title: ticket.subject,
          status: toOperationalStatus(ticket),
          sourceStatus: ticket.status,
          technician: ticket.assignedTechnicianName || visit?.assignedTechnicianName || 'Sin asignar',
          locationId: ticket.locationId,
          locationName: ticket.locationName,
          address: ticket.address,
          department: ticket.department,
          priority: ticket.priority,
          category: ticket.category || ticket.service || 'Soporte técnico',
          due: ticket.slaStatus || (ticket.dueDate ? `Vence ${new Date(ticket.dueDate).toLocaleString('es-PA')}` : 'Sin fecha SLA'),
          updatedAt: ticket.updatedAt,
          visitId: visit?.id,
          visitStatus: visit?.status,
          scheduledAt: visit?.scheduledDate ? `${visit.scheduledDate}${visit.scheduledTime ? ` · ${visit.scheduledTime}` : ''}` : undefined,
          asset: ticket.assetSnapshot?.code || ticket.asset || 'Sin equipo asociado',
        };
      }),
      technicians: technicians.map((technician) => ({
        id: technician.id,
        name: technician.name,
        status: technician.status,
        load: technician.activeTicketsCount,
        pendingVisits: technician.pendingVisitsCount,
      })),
      emailProposals: emails
        .filter((email) => !email.processed && email.aiAnalysis?.isSupportRequest && email.aiAnalysis.requiresExternalVisit)
        .map((email) => ({
          id: email.id,
          sender: email.fromName,
          subject: email.subject,
          excerpt: email.body.slice(0, 280),
          category: email.aiAnalysis?.probableCategory || 'Soporte técnico',
          confidence: Math.round((email.aiAnalysis?.confidence || 0) * 100),
          priority: email.aiAnalysis?.estimatedPriority === 'Crítica'
            ? 'urgent'
            : email.aiAnalysis?.estimatedPriority === 'Alta' ? 'pending' : 'scheduled',
          locationName: email.aiAnalysis?.extractedLocation || '',
          department: email.aiAnalysis?.extractedDepartment || '',
          requiresExternalVisit: Boolean(email.aiAnalysis?.requiresExternalVisit),
        })),
    };
  }, [emails, externalVisits, technicians, tickets]);

  useEffect(() => {
    if (!frameReady || !frameRef.current?.contentWindow) return;
    frameRef.current.contentWindow.postMessage({
      source: 'mesa-ayuda-ti',
      type: 'sync-operation-data',
      payload: operationalSnapshot,
    }, window.location.origin);
  }, [frameKey, frameReady, operationalSnapshot]);

  useEffect(() => {
    const updateTheme = () => setTheme(document.body.classList.contains('helpdesk-light') ? 'light' : 'dark');
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    updateTheme();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!frameReady || !frameRef.current?.contentWindow) return;
    frameRef.current.contentWindow.postMessage({
      source: 'mesa-ayuda-ti',
      type: 'sync-ui-state',
      payload: { theme, expanded: isExpanded },
    }, window.location.origin);
  }, [frameKey, frameReady, isExpanded, theme]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.source !== 'salidas-tecnicas-operativo') return;
      if (event.data.type === 'ready') setFrameReady(true);
      if (event.data.type === 'open-new-ticket') {
        setIsExpanded(false);
        if (event.data.prefill && typeof event.data.prefill === 'object') {
          window.dispatchEvent(new CustomEvent('helpdesk:ticket-prefill', { detail: event.data.prefill }));
        }
        setIsNewTicketOpen(true);
      }
      if (event.data.type === 'open-ticket') {
        setIsExpanded(false);
        const requestedLocation = typeof event.data.locationName === 'string' ? event.data.locationName.trim().toLowerCase() : '';
        const ticket = tickets.find((item) => item.id === event.data.ticketId)
          || (requestedLocation
            ? tickets.find((item) => item.locationName.trim().toLowerCase() === requestedLocation)
            : undefined);
        if (ticket) setSelectedTicketId(ticket.id);
        else setSection('linked');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [setIsNewTicketOpen, setSelectedTicketId, tickets]);

  useEffect(() => {
    if (!isExpanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isExpanded]);

  return (
    <div className="space-y-5 p-4 lg:p-8">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 dark:text-white lg:text-2xl">
            <Truck className="h-6 w-6 text-amber-500" />
            <span>Salidas técnicas</span>
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Mapa municipal, asignaciones, directorio de sedes y salidas vinculadas a tickets.
          </p>
        </div>

        <div className="inline-flex w-fit rounded-2xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSection('operations')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${section === 'operations' ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
          >
            <LayoutDashboard className="h-4 w-4" />
            Centro operativo
          </button>
          <button
            type="button"
            onClick={() => {
              setIsExpanded(false);
              setSection('linked');
            }}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${section === 'linked' ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
          >
            <ListChecks className="h-4 w-4" />
            Salidas vinculadas
            <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] dark:bg-white/10">{externalVisits.length}</span>
          </button>
        </div>
      </header>

      {section === 'operations' ? (
        <section className={`${isExpanded ? 'fixed inset-0 z-[100] flex h-dvh w-screen flex-col rounded-none border-0' : 'overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800'} bg-white shadow-2xl shadow-slate-950/30 dark:bg-slate-950`}>
          <div className={`${isExpanded ? 'absolute right-4 top-4 z-[110] rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-2xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95' : 'flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/90'}`}>
            {!isExpanded && <div className="flex items-center gap-3">
              <span className={`h-2.5 w-2.5 rounded-full ${frameReady ? 'bg-emerald-500' : 'animate-pulse bg-amber-500'}`} />
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Mapa y centro de mando integrado</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Directorio completo, filtros, búsquedas, tablero, correos, alertas y calidad de datos.
                </p>
              </div>
              {frameReady && (
                <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300 sm:inline-flex">
                  {operationalSnapshot.tickets.length} tickets reales sincronizados
                </span>
              )}
            </div>}
            <div className="flex items-center gap-2">
              {!isExpanded && <button
                type="button"
                onClick={() => {
                  setFrameReady(false);
                  setFrameKey((value) => value + 1);
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Recargar
              </button>}
              <button
                type="button"
                aria-pressed={isExpanded}
                onClick={() => setIsExpanded((value) => !value)}
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-500"
              >
                {isExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {isExpanded ? 'Volver a la vista normal' : 'Ampliar dentro del módulo'}
              </button>
            </div>
          </div>

          <div className={`${isExpanded ? 'h-full min-h-0 flex-1' : 'min-h-[760px]'} relative ${theme === 'dark' ? 'bg-slate-950' : 'bg-slate-100'}`}>
            {!frameReady && (
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-center gap-2 bg-blue-600/95 px-4 py-2 text-xs font-medium text-white">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                Cargando directorio y mapa operativo…
              </div>
            )}
            <iframe
              ref={frameRef}
              key={frameKey}
              title="Centro operativo de salidas técnicas"
              src="/api/technical-operations?embed=1"
              className={`${isExpanded ? 'h-full' : 'h-[1500px]'} w-full border-0 ${theme === 'dark' ? 'bg-slate-950' : 'bg-slate-100'}`}
              onLoad={() => setFrameReady(true)}
              allow="geolocation"
            />
          </div>
        </section>
      ) : (
        <div className="-mx-4 -mt-3 lg:-mx-8">
          <LinkedVisitsView />
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { 
  Inbox, 
  UserCheck, 
  Clock, 
  PauseCircle, 
  CheckCircle2, 
  Archive, 
  AlertOctagon, 
  Truck, 
  Sparkles, 
  UserX, 
  Calendar, 
  TrendingUp, 
  ArrowRight, 
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  HelpCircle,
  Building,
  Wrench
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { TicketStatus } from '../../types';
import { DashboardOperationsPanel } from './DashboardOperationsPanel';
import { useOperations } from '../../context/OperationsContext';
import { dashboardStats } from '../../lib/metrics';
import { isDefinitivelyResolved } from '../../lib/ticketPolicy';

export const DashboardView: React.FC = () => {
  const { 
    externalVisits: allVisits,
    technicians, 
    locations, 
    setActiveTab, 
    setTicketFilter,
    setSelectedTicketId,
    confirmExternalVisit,
    discardExternalVisitSuggestion,
    currentUser,
  } = useHelpDesk();
  const { visibleTickets: tickets } = useOperations();
  const externalVisits = allVisits.filter(visit => tickets.some(ticket => ticket.id === visit.ticketId));
  const stats = dashboardStats(tickets, externalVisits);
  const definitiveCount = tickets.filter(isDefinitivelyResolved).length;

  const [trendPeriod, setTrendPeriod] = useState<'day' | 'week' | 'month'>('day');

  // Interactive filter helpers
  const handleFilterStatus = (status: TicketStatus) => {
    setTicketFilter({ status });
    setActiveTab('tickets');
  };

  const handleFilterRequiresVisit = () => {
    setTicketFilter({ requiresVisit: true });
    setActiveTab('tickets');
  };

  const handleFilterUnassigned = () => {
    setTicketFilter({ technicianId: '__unassigned' });
    setActiveTab('tickets');
  };

  // AI Pending Suggestions (Section 3: Detección automática de salidas técnicas)
  const aiSuggestedTickets = tickets.filter(
    (t) => t.possibleExternalVisit && t.externalVisitStatus === 'Sugerida por IA'
  );

  return (
    <div className="space-y-6 p-4 lg:p-8">
      {/* Welcome Banner & System Quick Summary */}
      <div className="hd-dashboard-hero flex flex-col gap-4 rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-blue-950/40 p-6 shadow-xl lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              Mesa de Ayuda TI • Centro de Operaciones
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white lg:text-3xl">
            Dashboard Operativo en Tiempo Real
          </h1>
          <p className="mt-1 text-xs text-slate-400 max-w-2xl">
            Monitoreo en vivo de tickets, asignaciones, detección automática de salidas técnicas con IA y rendimiento de técnicos en sitio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-2.5 shadow-inner">
            <div className="text-[10px] uppercase font-bold text-slate-400">MTTR Promedio</div>
            <div className="text-lg font-bold text-white flex items-center gap-1.5">
              <span>{stats.averageResolutionHours}h</span>
              <span className="text-xs font-normal text-slate-400">con fecha de cierre registrada</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-2.5 shadow-inner">
            <div className="text-[10px] uppercase font-bold text-slate-400">Resolución definitiva</div>
            <div className="text-lg font-bold text-emerald-400 font-mono">{tickets.length ? `${Math.round(definitiveCount / tickets.length * 100)}%` : 'Sin datos'}</div>
          </div>
        </div>
      </div>

      <DashboardOperationsPanel />

      {/* SECTION 3 HIGHLIGHT: AI DETECTED EXTERNAL VISITS BANNER */}
      {aiSuggestedTickets.length > 0 && (
        <div className="hd-ai-attention rounded-3xl border border-amber-500/40 bg-gradient-to-r from-amber-950/30 via-slate-900 to-amber-950/20 p-5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40">
                <Sparkles className="h-5 w-5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-200">
                  Detección de Salidas Técnicas por IA ({aiSuggestedTickets.length} pendiente de revisión)
                </h3>
                <p className="text-xs text-slate-300">
                  La IA detectó requerimientos con alta probabilidad de necesitar un técnico en sitio físico. Revisa y confirma la sugerencia.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-300 border border-amber-500/30">
              Acción Requerida
            </span>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {aiSuggestedTickets.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 shadow-lg transition hover:border-amber-500/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-amber-400">{t.id}</span>
                    <h4 className="text-xs font-semibold text-slate-100 mt-0.5">{t.subject}</h4>
                  </div>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                    {t.locationName}
                  </span>
                </div>

                <div className="mt-2.5 rounded-xl border border-amber-500/20 bg-amber-950/20 p-2.5 text-[11px] text-amber-200/90 leading-relaxed">
                  <span className="font-semibold text-amber-300">Motivo IA: </span>
                  {t.aiVisitReason}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5">
                  <button
                    onClick={() => setSelectedTicketId(t.id)}
                    className="text-xs text-slate-400 hover:text-white transition flex items-center gap-1"
                  >
                    Ver detalles completos <ChevronRight className="h-3 w-3" />
                  </button>
                  {['Administrador', 'Supervisor', 'Mesa de Ayuda'].includes(currentUser.role) && t.approval?.status !== 'pending' && <div className="flex items-center gap-2">
                    <button
                      onClick={() => discardExternalVisitSuggestion(t.id)}
                      className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700 transition"
                    >
                      Descartar
                    </button>
                    <button
                      onClick={() => confirmExternalVisit(t.id)}
                      className="rounded-xl bg-amber-600 px-3 py-1 text-xs font-semibold text-white shadow-md shadow-amber-600/20 hover:bg-amber-500 transition"
                    >
                      Confirmar Salida
                    </button>
                  </div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 1: INTERACTIVE KPI CARDS GRID */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Estados de Tickets (Haz clic para filtrar)
          </h2>
          <span className="text-[11px] text-slate-500">
            Total {tickets.length} tickets registrados
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {/* Card: Abiertos */}
          <div
            id="kpi-abiertos"
            onClick={() => {
              setTicketFilter({});
              setActiveTab('tickets');
            }}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-blue-500 hover:bg-slate-800/90 hover:shadow-lg hover:shadow-blue-500/10"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-blue-400">
              <span className="text-xs font-semibold">Tickets Abiertos</span>
              <Inbox className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white tracking-tight">
              {stats.openTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Activos en cola</div>
          </div>

          {/* Card: Nuevos */}
          <div
            id="kpi-nuevos"
            onClick={() => handleFilterStatus('Nuevo')}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-sky-500 hover:bg-slate-800/90 hover:shadow-lg hover:shadow-sky-500/10"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-sky-400">
              <span className="text-xs font-semibold">Tickets Nuevos</span>
              <span className="flex h-2 w-2 rounded-full bg-sky-400"></span>
            </div>
            <div className="mt-2 text-2xl font-bold text-sky-400 tracking-tight">
              {stats.newTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Pendiente primer triaje</div>
          </div>

          {/* Card: Asignados */}
          <div
            id="kpi-asignados"
            onClick={() => handleFilterStatus('Asignado')}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-indigo-500 hover:bg-slate-800/90 hover:shadow-lg hover:shadow-indigo-500/10"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-indigo-400">
              <span className="text-xs font-semibold">Asignados</span>
              <UserCheck className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-indigo-300 tracking-tight">
              {stats.assignedTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Con técnico a cargo</div>
          </div>

          {/* Card: En Proceso */}
          <div
            id="kpi-en-proceso"
            onClick={() => handleFilterStatus('En Proceso')}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-blue-500 hover:bg-slate-800/90 hover:shadow-lg hover:shadow-blue-500/10"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-blue-400">
              <span className="text-xs font-semibold">En Proceso</span>
              <Clock className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-blue-400 tracking-tight">
              {stats.inProgressTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">En atención activa</div>
          </div>

          {/* Card: Pendientes */}
          <div
            id="kpi-pendientes"
            onClick={() => handleFilterStatus('Pendiente')}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-amber-500 hover:bg-slate-800/90 hover:shadow-lg hover:shadow-amber-500/10"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-amber-400">
              <span className="text-xs font-semibold">Pendientes</span>
              <PauseCircle className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-amber-400 tracking-tight">
              {stats.pendingTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Por repuesto o visita</div>
          </div>

          {/* Card: En Espera */}
          <div
            id="kpi-en-espera"
            onClick={() => handleFilterStatus('En Espera')}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-purple-500 hover:bg-slate-800/90 hover:shadow-lg hover:shadow-purple-500/10"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-purple-400">
              <span className="text-xs font-semibold">En Espera</span>
              <HelpCircle className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-purple-400 tracking-tight">
              {stats.waitingTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Esperando usuario/proveedor</div>
          </div>

          {/* Card: Resueltos */}
          <div
            id="kpi-resueltos"
            onClick={() => handleFilterStatus('Resuelto')}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-emerald-500 hover:bg-slate-800/90 hover:shadow-lg hover:shadow-emerald-500/10"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-emerald-400">
              <span className="text-xs font-semibold">Resueltos</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-400 tracking-tight">
              {stats.resolvedTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">{stats.resolvedToday} resueltos hoy</div>
          </div>

          {/* Card: Cerrados */}
          <div
            id="kpi-cerrados"
            onClick={() => handleFilterStatus('Cerrado')}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-slate-500 hover:bg-slate-800/90 hover:shadow-lg"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-slate-200">
              <span className="text-xs font-semibold">Cerrados</span>
              <Archive className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-300 tracking-tight">
              {stats.closedTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Conformidad confirmada</div>
          </div>

          {/* Card: Vencidos */}
          <div
            id="kpi-vencidos"
            onClick={() => {
              setTicketFilter({ status: 'Vencido' });
              setActiveTab('tickets');
            }}
            className="group cursor-pointer rounded-2xl border border-rose-900/50 bg-rose-950/20 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-rose-500 hover:bg-rose-950/40 hover:shadow-lg hover:shadow-rose-500/10"
          >
            <div className="flex items-center justify-between text-rose-400">
              <span className="text-xs font-semibold">Vencidos (SLA)</span>
              <AlertOctagon className="h-4 w-4 animate-bounce" />
            </div>
            <div className="mt-2 text-2xl font-bold text-rose-400 tracking-tight">
              {stats.overdueTickets}
            </div>
            <div className="mt-1 text-[10px] text-rose-300/70">Atención urgente</div>
          </div>

          {/* Card: Sin Asignar */}
          <div
            id="kpi-sin-asignar"
            onClick={handleFilterUnassigned}
            className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/80 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-orange-500 hover:bg-slate-800/90 hover:shadow-lg hover:shadow-orange-500/10"
          >
            <div className="flex items-center justify-between text-slate-400 group-hover:text-orange-400">
              <span className="text-xs font-semibold">Sin Técnico</span>
              <UserX className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-bold text-orange-400 tracking-tight">
              {stats.unassignedTickets}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Requiere asignación</div>
          </div>
        </div>
      </div>

      {/* SALIDAS TÉCNICAS HIGHLIGHT CARDS (Sections 1 & 4) */}
      <div className="hd-visits-summary rounded-3xl border border-slate-800 bg-slate-900/60 p-6 shadow-xl">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Truck className="h-5 w-5 text-amber-400" />
              <span>Operaciones de Salidas Técnicas en Sitio</span>
            </h2>
            <p className="text-xs text-slate-400">
              Gestión de técnicos que se trasladan físicamente a sucursales, plantas o salas corporativas.
            </p>
          </div>
          <button
            onClick={() => setActiveTab('visits')}
            className="flex items-center gap-1.5 rounded-xl bg-amber-500/20 border border-amber-500/30 px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30 transition self-start sm:self-auto"
          >
            <span>Ver Módulo Completo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {/* Card: Requieren Salida */}
          <div
            onClick={handleFilterRequiresVisit}
            className="cursor-pointer rounded-2xl border border-slate-800 bg-slate-950/70 p-4 transition hover:border-amber-500/50 hover:bg-slate-900"
          >
            <span className="text-xs text-slate-400">Tickets que Requieren Salida</span>
            <div className="mt-2 text-3xl font-bold text-amber-400 font-mono">
              {stats.ticketsRequiringVisit}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Confirmadas o detectadas por IA
            </div>
          </div>

          {/* Card: Salidas Pendientes */}
          <div
            onClick={() => setActiveTab('visits')}
            className="cursor-pointer rounded-2xl border border-slate-800 bg-slate-950/70 p-4 transition hover:border-amber-500/50 hover:bg-slate-900"
          >
            <span className="text-xs text-slate-400">Salidas Técnicas Pendientes / En Ruta</span>
            <div className="mt-2 text-3xl font-bold text-amber-300 font-mono">
              {stats.pendingVisits}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Programadas o técnicos en camino
            </div>
          </div>

          {/* Card: Salidas Realizadas */}
          <div
            onClick={() => setActiveTab('visits')}
            className="cursor-pointer rounded-2xl border border-slate-800 bg-slate-950/70 p-4 transition hover:border-emerald-500/50 hover:bg-slate-900"
          >
            <span className="text-xs text-slate-400">Salidas Técnicas Realizadas (Mes)</span>
            <div className="mt-2 text-3xl font-bold text-emerald-400 font-mono">
              {stats.completedVisits}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Con reporte y conformidad
            </div>
          </div>
        </div>
      </div>

      {/* DISTRIBUTION & WORKLOAD: Technicians & Locations */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Technicians Workload Table */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-blue-400" />
              <h3 className="text-sm font-bold text-white">Carga Activa por Técnico</h3>
            </div>
            <span className="text-[11px] text-slate-400">{technicians.length} técnicos en plantilla</span>
          </div>

          <div className="space-y-3">
            {technicians.map((tech) => (
              <div
                key={tech.id}
                onClick={() => {
                  setTicketFilter({ technicianId: tech.id });
                  setActiveTab('tickets');
                }}
                className="cursor-pointer rounded-2xl border border-slate-800 bg-slate-950/60 p-3 transition hover:border-slate-700 hover:bg-slate-900 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/20 text-xs font-bold text-blue-300 border border-blue-500/30">
                    {tech.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-200">{tech.name}</div>
                    <div className="text-[10px] text-slate-500">{tech.currentLocation || 'Mesa Central'}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-xs font-bold text-white">{tech.activeTicketsCount}</span>
                    <span className="text-[10px] text-slate-500 block">tickets activos</span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-semibold border ${
                      tech.status === 'Disponible'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : tech.status === 'En salida técnica'
                        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                        : 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                    }`}
                  >
                    {tech.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Locations Summary */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Building className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Tickets por Ubicación / Sede</h3>
            </div>
            <button
              onClick={() => setActiveTab('locations')}
              className="text-[11px] text-blue-400 hover:underline"
            >
              Ver catálogo de sedes
            </button>
          </div>

          <div className="space-y-3">
            {locations.slice(0, 4).map((loc) => {
              const count = tickets.filter((t) => t.locationId === loc.id && !isDefinitivelyResolved(t)).length;
              return (
                <div
                  key={loc.id}
                  onClick={() => {
                    setTicketFilter({ locationId: loc.id });
                    setActiveTab('tickets');
                  }}
                  className="cursor-pointer rounded-2xl border border-slate-800 bg-slate-950/60 p-3 transition hover:border-slate-700 hover:bg-slate-900 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-200">{loc.name}</div>
                    <div className="text-[10px] text-slate-500">{loc.department} • {loc.address}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-blue-400 font-mono">{count} abiertos</span>
                    <span className="text-[10px] text-slate-500 block">{loc.historicalTicketsCount} históricos</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

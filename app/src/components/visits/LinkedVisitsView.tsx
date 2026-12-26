import React, { useState } from 'react';
import { 
  Truck, 
  MapPin, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Calendar, 
  User, 
  Wrench, 
  Building, 
  ExternalLink,
  Navigation,
  CheckCircle,
  XCircle,
  Plus
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { ExternalVisit, ExternalVisitStatus } from '../../types';
import { MiniMapComponent } from './MiniMapComponent';
import { UnresolvedVisitModal } from './UnresolvedVisitModal';
import { useOperations } from '../../context/OperationsContext';

export const LinkedVisitsView: React.FC = () => {
  const { 
    externalVisits: allVisits,
    updateExternalVisit, 
    setSelectedTicketId, 
    selectedVisitId, 
    setSelectedVisitId,
    tickets,
    setIsNewTicketOpen
  } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const externalVisits = allVisits.filter(visit => visibleTickets.some(ticket => ticket.id === visit.ticketId));

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [unresolvedModalVisit, setUnresolvedModalVisit] = useState<ExternalVisit | null>(null);
  const [showMap, setShowMap] = useState<boolean>(true);

  const statusesList: { label: string; value: string }[] = [
    { label: 'Todas las Salidas', value: 'all' },
    { label: 'Programadas / Asignadas', value: 'Programada' },
    { label: 'En Camino', value: 'En camino' },
    { label: 'En Sitio / Atención', value: 'En sitio' },
    { label: 'Resueltas', value: 'Resuelta' },
    { label: 'No Resueltas', value: 'No resuelta' },
  ];

  const filteredVisits = externalVisits.filter((v) => {
    if (filterStatus === 'all') return true;
    if (filterStatus === 'Programada') {
      return ['Programada', 'Pendiente', 'Técnico asignado'].includes(v.status);
    }
    if (filterStatus === 'En sitio') {
      return ['En sitio', 'En atención'].includes(v.status);
    }
    return v.status === filterStatus;
  });

  const getStatusBadge = (status: ExternalVisitStatus) => {
    switch (status) {
      case 'Pendiente':
      case 'Programada':
        return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
      case 'Técnico asignado':
        return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40';
      case 'En camino':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse';
      case 'En sitio':
      case 'En atención':
        return 'bg-purple-500/20 text-purple-300 border-purple-500/40';
      case 'Resuelta':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      case 'No resuelta':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      default:
        return 'bg-slate-500/20 text-slate-300 border-slate-500/40';
    }
  };

  // Status transitions
  const handleMarkEnCamino = (visitId: string) => {
    const now = new Date().toTimeString().slice(0, 5);
    updateExternalVisit(visitId, {
      status: 'En camino',
      departureTime: now,
    });
  };

  const handleMarkEnSitio = (visitId: string) => {
    const now = new Date().toTimeString().slice(0, 5);
    updateExternalVisit(visitId, {
      status: 'En sitio',
      arrivalTime: now,
    });
  };

  const handleMarkResuelta = (visitId: string) => {
    const now = new Date().toTimeString().slice(0, 5);
    updateExternalVisit(visitId, {
      status: 'Resuelta',
      completionTime: now,
      visitResult: {
        resolved: true,
        summary: 'Incidencia solucionada satisfactoriamente en sitio por el técnico asignado.',
        requiresFollowUp: false,
      },
    });
  };

  return (
    <div className="space-y-6 p-4 lg:p-8">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white lg:text-2xl flex items-center gap-2">
            <Truck className="h-6 w-6 text-amber-400" />
            <span>Gestión de Salidas Técnicas a Sedes</span>
          </h1>
          <p className="text-xs text-slate-400">
            Control de traslados físicos, herramientas, estados en ruta y registro de conformidades o motivos de no resolución.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowMap(!showMap)}
            className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
          >
            {showMap ? 'Ocultar Mini-Mapa' : 'Ver Mini-Mapa'}
          </button>
        </div>
      </div>

      {/* Mini-map Component (Section 5) */}
      {showMap && <MiniMapComponent />}

      {/* Filters Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        {statusesList.map((st) => {
          const isSelected = filterStatus === st.value;
          return (
            <button
              key={st.value}
              onClick={() => setFilterStatus(st.value)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition ${
                isSelected
                  ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20'
                  : 'bg-slate-900 text-slate-400 border border-slate-800 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {st.label}
            </button>
          );
        })}
      </div>

      {/* Visits Cards Grid */}
      <div className="space-y-4">
        {filteredVisits.length === 0 ? (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-12 text-center text-slate-400">
            <Truck className="mx-auto h-8 w-8 text-slate-500 mb-2" />
            <p className="text-sm font-semibold">No hay salidas técnicas en este estado.</p>
          </div>
        ) : (
          filteredVisits.map((v) => (
            <div
              key={v.id}
              data-visit-status={v.status}
              className={`rounded-3xl border p-5 shadow-xl transition-all ${
                selectedVisitId === v.id
                  ? 'border-amber-500/60 bg-slate-900'
                  : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
              }`}
            >
              {/* Card Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-xl">
                    {v.id}
                  </span>

                  <button
                    onClick={() => setSelectedTicketId(v.ticketId)}
                    className="flex items-center gap-1 font-mono text-xs font-semibold text-blue-400 hover:underline"
                  >
                    <span>{v.ticketId}</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>

                  <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${getStatusBadge(v.status)}`}>
                    {v.status}
                  </span>

                  <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                    Prioridad {v.priority}
                  </span>
                </div>

                {/* Scheduled Date */}
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" />
                  <span>Programada: <strong>{v.scheduledDate} a las {v.scheduledTime}</strong></span>
                </div>
              </div>

              {/* Card Body */}
              <div className="mt-4 grid gap-4 lg:grid-cols-3">
                {/* Location and Applicant */}
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                    <Building className="h-3.5 w-3.5 text-blue-400" />
                    <span>{v.locationName}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 pl-5">
                    {v.address} • {v.department}
                  </div>
                  <div className="text-[11px] text-slate-400 pl-5">
                    Solicitante: <span className="text-slate-300">{v.applicantName}</span> (Colaborador: {v.affectedCollaborator})
                  </div>
                </div>

                {/* Reason & Status description */}
                <div className="space-y-1 text-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Motivo de la Salida Presencial
                  </span>
                  <p className="text-slate-200 text-xs leading-relaxed">
                    {v.reason}
                  </p>
                  {v.observations && (
                    <p className="text-[11px] text-slate-400 italic">
                      Obs: {v.observations}
                    </p>
                  )}
                </div>

                {/* Technician & Equipment */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600/20 text-xs font-bold text-blue-300 border border-blue-500/30">
                      {v.assignedTechnicianName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-200">{v.assignedTechnicianName}</div>
                      <div className="text-[10px] text-slate-500">Técnico Desplazado</div>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                      Herramientas Requeridas:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {v.requiredEquipment.map((eq, i) => (
                        <span
                          key={i}
                          className="rounded-md bg-slate-950 border border-slate-800 px-2 py-0.5 text-[10px] text-slate-300"
                        >
                          {eq}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* If unresolved result recorded */}
              {v.status === 'No resuelta' && v.visitResult && (
                <div className="mt-3 rounded-2xl border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-200">
                  <div className="font-bold flex items-center gap-1.5 text-rose-300">
                    <AlertTriangle className="h-4 w-4" />
                    <span>Visita No Resuelta: {v.visitResult.unresolvedReason}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-rose-200/90 leading-relaxed">
                    {v.visitResult.unresolvedDetails}
                  </p>
                  {v.visitResult.rescheduledToDate && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-300">
                      Reprogramación sugerida: {v.visitResult.rescheduledToDate}
                    </p>
                  )}
                </div>
              )}

              {/* Card Bottom Actions: Operational transitions */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
                <div className="flex items-center gap-3 text-[11px] text-slate-400">
                  {v.departureTime && <span>Salida: <strong className="text-slate-200">{v.departureTime}</strong></span>}
                  {v.arrivalTime && <span>Llegada: <strong className="text-slate-200">{v.arrivalTime}</strong></span>}
                  {v.completionTime && <span>Fin: <strong className="text-slate-200">{v.completionTime}</strong></span>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Transition: En Camino */}
                  {['Programada', 'Pendiente', 'Técnico asignado'].includes(v.status) && (
                    <button
                      onClick={() => handleMarkEnCamino(v.id)}
                      className="flex items-center gap-1.5 rounded-xl bg-amber-600/30 border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-600/40 transition"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>Marcar En Camino</span>
                    </button>
                  )}

                  {/* Transition: En Sitio */}
                  {v.status === 'En camino' && (
                    <button
                      onClick={() => handleMarkEnSitio(v.id)}
                      className="flex items-center gap-1.5 rounded-xl bg-purple-600/30 border border-purple-500/40 px-3 py-1.5 text-xs font-semibold text-purple-300 hover:bg-purple-600/40 transition"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Marcar Llegada a Sede</span>
                    </button>
                  )}

                  {/* Resolution options */}
                  {['En camino', 'En sitio', 'En atención'].includes(v.status) && (
                    <>
                      <button
                        onClick={() => setUnresolvedModalVisit(v)}
                        className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>No Resuelta (Seguimiento)</span>
                      </button>

                      <button
                        onClick={() => handleMarkResuelta(v.id)}
                        className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-500 transition"
                      >
                        <CheckCircle className="h-3.5 w-3.5" />
                        <span>Culminar Resuelta</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal for registering an unresolved visit */}
      {unresolvedModalVisit && (
        <UnresolvedVisitModal
          visit={unresolvedModalVisit}
          onClose={() => setUnresolvedModalVisit(null)}
        />
      )}
    </div>
  );
};

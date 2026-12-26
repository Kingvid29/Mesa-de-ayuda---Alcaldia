import React, { useState } from 'react';
import { 
  Building, 
  MapPin, 
  Phone, 
  User, 
  Cpu, 
  History, 
  AlertCircle, 
  CheckCircle2, 
  ExternalLink,
  Plus,
  Search
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { LocationItem } from '../../types';

export const LocationsView: React.FC = () => {
  const { locations, tickets, setSelectedTicketId, setTicketFilter, setActiveTab } = useHelpDesk();
  const [selectedLocId, setSelectedLocId] = useState<string>(locations[0]?.id || 'LOC-01');
  const [search, setSearch] = useState('');

  const selectedLoc = locations.find((l) => l.id === selectedLocId) || locations[0];

  const filteredLocations = locations.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.address.toLowerCase().includes(search.toLowerCase()) ||
      l.department.toLowerCase().includes(search.toLowerCase())
  );

  const locTickets = tickets.filter((t) => t.locationId === selectedLoc.id);
  const openTickets = locTickets.filter((t) => t.status !== 'Cerrado' && t.status !== 'Resuelto');

  return (
    <div className="space-y-6 p-4 lg:p-8">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white lg:text-2xl flex items-center gap-2">
            <Building className="h-6 w-6 text-blue-400" />
            <span>Catálogo de Ubicaciones, Sedes & Activos TI</span>
          </h1>
          <p className="text-xs text-slate-400">
            Administración de sedes corporativas, contactos locales, inventario de equipos y registro de incidentes recurrentes.
          </p>
        </div>
      </div>

      {/* Grid: Locations Selector on Left (4 cols), Selected Location Full Details on Right (8 cols) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left list */}
        <div className="lg:col-span-4 space-y-3">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar sede o departamento..."
              className="w-full rounded-2xl border border-slate-800 bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            {filteredLocations.map((loc) => {
              const isSelected = selectedLoc.id === loc.id;
              const activeCount = tickets.filter(
                (t) => t.locationId === loc.id && t.status !== 'Cerrado' && t.status !== 'Resuelto'
              ).length;

              return (
                <div
                  key={loc.id}
                  onClick={() => setSelectedLocId(loc.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                    isSelected
                      ? 'border-blue-500/60 bg-slate-900 shadow-lg shadow-blue-500/10'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900/90'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-slate-200">{loc.name}</span>
                    {activeCount > 0 && (
                      <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300 border border-rose-500/30">
                        {activeCount} abiertos
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 truncate">{loc.address}</div>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                    <span>{loc.department}</span>
                    <span>{loc.assetsCount} activos registrados</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Details Panel */}
        <div className="lg:col-span-8 rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl space-y-6">
          {/* Header of Location */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <span className="font-mono text-xs font-bold text-blue-400 bg-blue-500/10 border border-blue-500/30 px-2.5 py-1 rounded-xl">
                {selectedLoc.id}
              </span>
              <h2 className="mt-2 text-xl font-bold text-white">{selectedLoc.name}</h2>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                <MapPin className="h-3.5 w-3.5 text-slate-500" />
                <span>{selectedLoc.address} • {selectedLoc.department}</span>
              </div>
            </div>

            <button
              onClick={() => {
                setTicketFilter({ locationId: selectedLoc.id });
                setActiveTab('tickets');
              }}
              className="flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/20 transition self-start sm:self-auto"
            >
              <span>Ver Tickets de Sede</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Quick info cards: Contact person, Last Tech, Assets count */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Contacto Local
              </span>
              <div className="text-xs font-semibold text-slate-200">{selectedLoc.contactPerson}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{selectedLoc.contactPhone}</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Técnico Frecuente
              </span>
              <div className="text-xs font-semibold text-slate-200">
                {selectedLoc.lastAssignedTechnicianName || 'Kenneth Prado'}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">Soporte en Sitio TI</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                Total de Activos
              </span>
              <div className="text-lg font-bold text-blue-400 font-mono">
                {selectedLoc.assetsCount} dispositivos
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">{locTickets.length} tickets en histórico</div>
            </div>
          </div>

          {/* Frequent Issues in this Location */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <h3 className="text-xs font-bold text-white mb-2 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-400" />
              <span>Problemas Frecuentes Reportados en esta Sede</span>
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {selectedLoc.frequentIssues.map((issue, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-xs text-slate-300 flex items-center gap-2"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0"></span>
                  <span>{issue}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Currently Open Tickets in Location */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Tickets Abiertos Actualmente en {selectedLoc.name} ({openTickets.length})
            </h3>

            {openTickets.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 text-center text-xs text-emerald-400">
                No hay tickets pendientes o abiertos en esta sede. Todos los requerimientos se encuentran resueltos.
              </div>
            ) : (
              <div className="space-y-2">
                {openTickets.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTicketId(t.id)}
                    className="cursor-pointer rounded-2xl border border-slate-800 bg-slate-950 p-3.5 transition hover:border-blue-500/40 hover:bg-slate-900 flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-400">{t.id}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.2 text-[10px] text-slate-300">
                          {t.status}
                        </span>
                        <span className="rounded bg-blue-500/20 px-1.5 py-0.2 text-[10px] text-blue-300">
                          {t.priority}
                        </span>
                      </div>
                      <h4 className="text-xs font-semibold text-slate-200 mt-1">{t.subject}</h4>
                      <p className="text-[11px] text-slate-500">Solicitante: {t.applicantName} • {t.service}</p>
                    </div>

                    <ExternalLink className="h-4 w-4 text-slate-500" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

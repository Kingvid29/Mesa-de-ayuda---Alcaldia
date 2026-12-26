import React, { useState } from 'react';
import { MapPin, Building, AlertCircle, User, Wrench, X } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { LocationItem } from '../../types';

export const MiniMapComponent: React.FC = () => {
  const { locations, tickets, technicians, setSelectedTicketId } = useHelpDesk();
  const [selectedLocation, setSelectedLocation] = useState<LocationItem | null>(null);

  // Map coordinates representation in viewBox 0 0 800 400
  const getCoords = (locId: string) => {
    switch (locId) {
      case 'LOC-01': return { x: 420, y: 180, labelPos: 'top' }; // Sede Central
      case 'LOC-02': return { x: 620, y: 150, labelPos: 'bottom' }; // Costa del Este
      case 'LOC-03': return { x: 230, y: 260, labelPos: 'top' }; // Planta Industrial
      case 'LOC-04': return { x: 380, y: 90, labelPos: 'bottom' }; // Sede Norte
      default: return { x: 300, y: 200, labelPos: 'top' };
    }
  };

  const activeTicketsInLoc = (locId: string) => {
    return tickets.filter((t) => t.locationId === locId && t.status !== 'Cerrado' && t.status !== 'Resuelto');
  };

  return (
    <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shadow-2xl relative overflow-hidden">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MapPin className="h-4 w-4 text-rose-500 animate-pulse" />
            <span>Mapa Interactivo de Sedes y Salidas Técnicas</span>
          </h3>
          <p className="text-xs text-slate-400">
            Haz clic sobre cualquier sede para ver tickets abiertos, problemas recurrentes y técnicos en zona.
          </p>
        </div>
        <span className="rounded-xl border border-slate-700 bg-slate-950/80 px-2.5 py-1 text-[10px] font-mono text-slate-300">
          {locations.length} Sedes Corporativas
        </span>
      </div>

      {/* SVG Canvas Map */}
      <div className="relative h-64 sm:h-72 w-full rounded-2xl border border-slate-800 bg-slate-950/90 overflow-hidden">
        {/* Subtle grid pattern background */}
        <svg className="absolute inset-0 h-full w-full opacity-20" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#38bdf8" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>

        {/* Territory stylized silhouette */}
        <svg viewBox="0 0 800 400" className="h-full w-full">
          {/* Road / connection vectors between hubs */}
          <path
            d="M 230 260 Q 320 220 420 180 T 620 150"
            fill="none"
            stroke="#1e293b"
            strokeWidth="3"
            strokeDasharray="6 6"
          />
          <path
            d="M 380 90 L 420 180"
            fill="none"
            stroke="#1e293b"
            strokeWidth="3"
            strokeDasharray="6 6"
          />

          {/* Interactive Pins */}
          {locations.map((loc) => {
            const { x, y } = getCoords(loc.id);
            const openCount = activeTicketsInLoc(loc.id).length;
            const isSelected = selectedLocation?.id === loc.id;

            return (
              <g
                key={loc.id}
                className="cursor-pointer group"
                onClick={() => setSelectedLocation(loc)}
              >
                {/* Pulsing ring if tickets open */}
                {openCount > 0 && (
                  <circle
                    cx={x}
                    cy={y}
                    r="20"
                    className="fill-rose-500/20 animate-ping"
                  />
                )}

                {/* Pin Circle */}
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? "14" : "10"}
                  className={`transition-all ${
                    openCount > 0
                      ? 'fill-rose-500 stroke-rose-300 stroke-2'
                      : 'fill-blue-500 stroke-blue-300 stroke-2'
                  }`}
                />

                {/* Inner Icon or badge */}
                <text
                  x={x}
                  y={y + 3.5}
                  textAnchor="middle"
                  className="fill-white font-bold text-[9px] pointer-events-none"
                >
                  {openCount}
                </text>

                {/* Label */}
                <text
                  x={x}
                  y={y + 24}
                  textAnchor="middle"
                  className="fill-slate-300 text-[11px] font-semibold tracking-wide drop-shadow pointer-events-none"
                >
                  {loc.name.split('-')[0].trim()}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legend */}
        <div className="absolute bottom-2 left-3 flex items-center gap-3 rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-1.5 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 inline-block"></span>
            Tickets Abiertos
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500 inline-block"></span>
            Sede Operativa Normal
          </span>
        </div>
      </div>

      {/* Selected Location Details Drawer / Card (Section 5: "Al presionar una sede: mostrar tickets abiertos, problemas frecuentes, último técnico asignado") */}
      {selectedLocation && (
        <div className="mt-4 rounded-2xl border border-blue-500/30 bg-slate-950 p-4 shadow-xl">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Building className="h-4 w-4 text-blue-400" />
                <h4 className="text-sm font-bold text-white">{selectedLocation.name}</h4>
                <span className="rounded-full bg-blue-500/20 px-2 py-0.2 text-[10px] text-blue-300">
                  {selectedLocation.department}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">{selectedLocation.address}</p>
            </div>
            <button
              onClick={() => setSelectedLocation(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {/* Open Tickets */}
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Tickets Abiertos en Sede ({activeTicketsInLoc(selectedLocation.id).length})
              </span>
              {activeTicketsInLoc(selectedLocation.id).length === 0 ? (
                <p className="text-xs text-emerald-400">Sin tickets activos en este momento.</p>
              ) : (
                <div className="space-y-1.5 max-h-24 overflow-y-auto pr-1">
                  {activeTicketsInLoc(selectedLocation.id).map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTicketId(t.id)}
                      className="cursor-pointer text-xs text-blue-300 hover:underline flex items-center justify-between"
                    >
                      <span className="font-mono">{t.id}</span>
                      <span className="text-slate-400 truncate max-w-[140px] text-[11px]">
                        {t.subject}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Frequent Issues */}
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Problemas Frecuentes
              </span>
              <ul className="space-y-1 text-xs text-slate-300">
                {selectedLocation.frequentIssues.map((issue, idx) => (
                  <li key={idx} className="flex items-center gap-1.5 text-[11px]">
                    <span className="h-1 w-1 rounded-full bg-amber-400"></span>
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Last Assigned Technician & Assets */}
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Técnico Habitual / Contacto
              </span>
              <div className="flex items-center gap-2 mt-1">
                <User className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-semibold text-slate-200">
                  {selectedLocation.lastAssignedTechnicianName || 'Kenneth Prado'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Contacto local: {selectedLocation.contactPerson} ({selectedLocation.contactPhone})
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { Calendar, Clock, User, Wrench, X, CheckCircle2 } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';

interface ScheduleVisitModalProps {
  ticketId: string;
  onClose: () => void;
}

export const ScheduleVisitModal: React.FC<ScheduleVisitModalProps> = ({ ticketId, onClose }) => {
  const { tickets, technicians, scheduleVisit } = useHelpDesk();
  const ticket = tickets.find((t) => t.id === ticketId);

  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  const [scheduledDate, setScheduledDate] = useState(tomorrow);
  const [scheduledTime, setScheduledTime] = useState('09:30');
  const [technicianId, setTechnicianId] = useState(ticket?.assignedTechnicianId || technicians[0]?.id || 'TECH-01');
  const [selectedEquip, setSelectedEquip] = useState<string[]>([
    'Kit de herramientas destornilladores',
    'Tester de red RJ45',
    'Laptop de diagnóstico',
  ]);
  const [customEquip, setCustomEquip] = useState('');

  const commonTools = [
    'Kit de herramientas destornilladores',
    'Tester de red RJ45',
    'Ponchadora de red',
    'Laptop de diagnóstico',
    'Multímetro digital',
    'Cables patch cord Cat6',
    'Soporte VESA y taladro',
    'Rodillo de reemplazo Zebra',
    'Alcohol isopropílico 99%',
  ];

  const toggleTool = (tool: string) => {
    if (selectedEquip.includes(tool)) {
      setSelectedEquip(selectedEquip.filter((t) => t !== tool));
    } else {
      setSelectedEquip([...selectedEquip, tool]);
    }
  };

  const handleAddCustom = () => {
    if (customEquip.trim() && !selectedEquip.includes(customEquip.trim())) {
      setSelectedEquip([...selectedEquip, customEquip.trim()]);
      setCustomEquip('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    scheduleVisit(ticket.id, scheduledDate, scheduledTime, technicianId, selectedEquip);
    onClose();
  };

  if (!ticket) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-white">Programar Salida Técnica</h3>
            <p className="text-[11px] text-slate-400">
              Para {ticket.id} • {ticket.locationName}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Fecha Programada *
              </label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Hora Estimada de Llegada *
              </label>
              <input
                type="time"
                required
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Técnico a Desplazar *
            </label>
            <select
              value={technicianId}
              onChange={(e) => setTechnicianId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
            >
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.status} - {t.activeTicketsCount} tickets)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">
              Herramientas y Equipamiento Requerido
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
              {commonTools.map((tool) => {
                const active = selectedEquip.includes(tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => toggleTool(tool)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition ${
                      active
                        ? 'bg-blue-600/30 text-blue-300 border-blue-500/50'
                        : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {tool}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={customEquip}
                onChange={(e) => setCustomEquip(e.target.value)}
                placeholder="Otro repuesto o herramienta..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustom}
                className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
              >
                Agregar
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500"
            >
              Confirmar Programación
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

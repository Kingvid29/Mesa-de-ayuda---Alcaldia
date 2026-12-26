import React, { useState } from 'react';
import { AlertTriangle, X, Calendar, ArrowRight } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { UnresolvedReason, ExternalVisit } from '../../types';

interface UnresolvedVisitModalProps {
  visit: ExternalVisit;
  onClose: () => void;
}

export const UnresolvedVisitModal: React.FC<UnresolvedVisitModalProps> = ({ visit, onClose }) => {
  const { registerUnresolvedVisit } = useHelpDesk();

  const reasons: UnresolvedReason[] = [
    'Falta de herramientas o repuestos',
    'No se encontró al usuario',
    'Problema requiere reemplazo de equipo',
    'Falla de proveedor externo',
    'Acceso denegado a sede',
    'Otro',
  ];

  const [selectedReason, setSelectedReason] = useState<UnresolvedReason>(reasons[0]);
  const [details, setDetails] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) {
      setErrorMsg('Debes ingresar los detalles de la situación por la que no se pudo resolver.');
      return;
    }

    registerUnresolvedVisit(visit.id, selectedReason, details.trim(), rescheduleDate || undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border border-rose-500/40 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
            <h3 className="text-sm font-bold text-white">
              Marcar Salida Técnica {visit.id} como No Resuelta
            </h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            De acuerdo a la política operativa, cuando un técnico en sitio no puede solucionar la incidencia, debe registrarse el motivo formal y si se requiere reprogramación con repuestos o nuevo equipo.
          </p>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Motivo Principal *
            </label>
            <select
              value={selectedReason}
              onChange={(e) => setSelectedReason(e.target.value as UnresolvedReason)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-200 focus:border-rose-500 focus:outline-none"
            >
              {reasons.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Detalle de la Situación y Diagnóstico en Sitio *
            </label>
            <textarea
              required
              rows={3}
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Explica qué repuesto faltó, qué prueba falló o por qué no se pudo completar..."
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-3 text-xs text-slate-200 focus:border-rose-500 focus:outline-none leading-relaxed"
            />
            {errorMsg && (
              <p className="mt-1 text-xs text-rose-400 font-medium">
                ⚠️ {errorMsg}
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 mb-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>Fecha de Reprogramación Sugerida (Opcional)</span>
            </label>
            <input
              type="date"
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-rose-500 focus:outline-none"
            />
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
              className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-600/25 hover:bg-rose-500"
            >
              <span>Registrar No Resuelta</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

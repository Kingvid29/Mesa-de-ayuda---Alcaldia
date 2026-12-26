import React, { useState } from 'react';
import { ShieldCheck, Search, Filter, Clock, User, ArrowRight, ShieldAlert } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';

export const AuditView: React.FC = () => {
  const { auditLogs } = useHelpDesk();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  const actionsList = [
    'all',
    'Creación de Ticket',
    'Asignación de Técnico',
    'Actualización de Ticket',
    'Salida Técnica Confirmada',
    'Descartó Salida Técnica',
    'Salida No Resuelta Registrada',
    'Sincronización Graph API',
  ];

  const filteredLogs = auditLogs.filter((log) => {
    if (actionFilter !== 'all' && log.action !== actionFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        log.user.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        (log.newValue && log.newValue.toLowerCase().includes(q)) ||
        (log.previousValue && log.previousValue.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 p-4 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white lg:text-2xl flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-emerald-400" />
            <span>Auditoría de Seguridad & Trazabilidad Inmutable</span>
          </h1>
          <p className="text-xs text-slate-400">
            Registro estricto de quién modificó tickets, reasignó técnicos, confirmó salidas o alteró estados.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por usuario, ID de ticket (TK-1042), valor..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 focus:border-emerald-500 focus:outline-none"
        >
          <option value="all">Todas las Acciones</option>
          {actionsList.slice(1).map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/80 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Timestamp / Sesión</th>
                <th className="px-4 py-3">Usuario & Rol</th>
                <th className="px-4 py-3">Acción Registrada</th>
                <th className="px-4 py-3">Entidad / ID</th>
                <th className="px-4 py-3">Cambio (Previo → Nuevo)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/30 transition">
                  <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                    <div className="font-mono text-slate-200">{log.timestamp}</div>
                    <div className="text-[10px] text-slate-500">{log.ipAddress}</div>
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-semibold text-slate-200">{log.user}</div>
                    <span className="inline-block rounded border border-slate-700 bg-slate-800 px-1.5 py-0.2 text-[9px] font-medium text-slate-300">
                      {log.role}
                    </span>
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap font-medium text-blue-300">
                    {log.action}
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap font-mono font-bold text-slate-300">
                    {log.entityId}
                  </td>

                  <td className="px-4 py-3 text-slate-300 max-w-xs truncate">
                    {log.previousValue || log.newValue ? (
                      <div className="flex items-center gap-1.5 text-[11px] font-mono">
                        {log.previousValue && (
                          <span className="line-through text-rose-400/80">{log.previousValue}</span>
                        )}
                        {log.previousValue && log.newValue && <ArrowRight className="h-3 w-3 text-slate-500" />}
                        {log.newValue && (
                          <span className="text-emerald-400">{log.newValue}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-500 text-[11px]">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

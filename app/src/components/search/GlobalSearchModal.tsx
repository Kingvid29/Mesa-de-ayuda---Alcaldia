import React, { useState, useMemo, useDeferredValue, useEffect } from 'react';
import { 
  Search, 
  X, 
  Ticket as TicketIcon, 
  Truck, 
  Building, 
  BookOpen, 
  User, 
  ArrowRight 
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { useOperations } from '../../context/OperationsContext';
import { useDialog } from '../../lib/useDialog';
import { writePreference } from '../../lib/storage';

export const GlobalSearchModal: React.FC = () => {
  const { 
    isGlobalSearchOpen, 
    setIsGlobalSearchOpen, 
    externalVisits: allVisits,
    locations, 
    technicians, 
    articles,
    employees,
    assets,
    registryStatus,
    loadRegistry,
    currentUser,
    setSelectedTicketId,
    setSelectedVisitId,
    setActiveTab
  } = useHelpDesk();

  const [query, setQuery] = useState('');
  const dialogRef = useDialog(isGlobalSearchOpen, () => setIsGlobalSearchOpen(false));
  const deferredQuery = useDeferredValue(query);
  const { visibleTickets: tickets } = useOperations();
  const externalVisits = useMemo(() => allVisits.filter(visit => tickets.some(ticket => ticket.id === visit.ticketId)), [allVisits, tickets]);

  useEffect(() => {
    if (isGlobalSearchOpen && registryStatus === 'idle') void loadRegistry();
  }, [isGlobalSearchOpen, loadRegistry, registryStatus]);

  const results = useMemo(() => {
    if (!deferredQuery.trim()) return null;
    const q = deferredQuery.trim().toLocaleLowerCase('es');

    // Matching tickets
    const matchedTickets = tickets.filter(
      (t) =>
        t.id.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.applicantName.toLowerCase().includes(q) ||
        t.affectedCollaborator.toLowerCase().includes(q) ||
        t.locationName.toLowerCase().includes(q)
    ).slice(0, 4);

    // Matching visits
    const matchedVisits = externalVisits.filter(
      (v) =>
        v.id.toLowerCase().includes(q) ||
        v.ticketId.toLowerCase().includes(q) ||
        v.locationName.toLowerCase().includes(q) ||
        v.reason.toLowerCase().includes(q) ||
        v.assignedTechnicianName.toLowerCase().includes(q)
    ).slice(0, 3);

    // Matching locations
    const matchedLocations = locations.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.address.toLowerCase().includes(q) ||
        l.department.toLowerCase().includes(q)
    ).slice(0, 2);

    // Matching knowledge articles
    const matchedArticles = articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.keywords || a.tags || []).some((k) => k.toLowerCase().includes(q))
    ).slice(0, 2);

    const matchedEmployees = employees.filter((employee) =>
      `${employee.name} ${employee.idNumber} ${employee.email} ${employee.organizationalUnit}`.toLocaleLowerCase('es').includes(q)
    ).slice(0, 3);

    const matchedAssets = assets.filter((asset) =>
      [asset.code, asset.brand, asset.model, asset.serialNumber, asset.assignedUser, asset.employeeId, asset.location, asset.hostname, asset.ipAddress]
        .filter(Boolean).join(' ').toLocaleLowerCase('es').includes(q)
    ).slice(0, 3);

    return {
      tickets: matchedTickets,
      visits: matchedVisits,
      locations: matchedLocations,
      articles: matchedArticles,
      employees: matchedEmployees,
      assets: matchedAssets,
    };
  }, [deferredQuery, tickets, externalVisits, locations, articles, employees, assets]);

  if (!isGlobalSearchOpen || currentUser.role === 'Usuario') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 p-4 pt-20 backdrop-blur-sm">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Búsqueda global" tabIndex={-1} className="w-full max-w-2xl max-h-[80dvh] flex flex-col rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Search input field */}
        <div className="flex items-center border-b border-slate-800 bg-slate-950/80 px-4 py-3">
          <Search className="h-5 w-5 text-slate-400 mr-3" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tickets (TK-1042), salidas (ST-201), sedes, guías o técnicos..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <button
            onClick={() => setIsGlobalSearchOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results Body */}
        <div className="max-h-[460px] overflow-y-auto p-4 space-y-4">
          {!results ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Escribe cualquier término para buscar simultáneamente en todos los módulos del Help Desk.
            </div>
          ) : results.tickets.length === 0 &&
            results.visits.length === 0 &&
            results.locations.length === 0 &&
            results.articles.length === 0 &&
            results.employees.length === 0 &&
            results.assets.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No se encontraron coincidencias para "{query}".
            </div>
          ) : (
            <>
              {/* Tickets Section */}
              {results.tickets.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <TicketIcon className="h-3.5 w-3.5 text-blue-400" />
                    <span>Tickets ({results.tickets.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {results.tickets.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => {
                          setSelectedTicketId(t.id);
                          setIsGlobalSearchOpen(false);
                        }}
                        className="cursor-pointer rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 transition hover:border-blue-500 hover:bg-slate-800/80 flex items-center justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-blue-400">{t.id}</span>
                            <span className="text-xs font-semibold text-slate-200">{t.subject}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {t.applicantName} • {t.locationName} • <span className="text-slate-400">{t.status}</span>
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-slate-600" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* External Visits Section */}
              {results.visits.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 text-amber-400" />
                    <span>Salidas Técnicas ({results.visits.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {results.visits.map((v) => (
                      <div
                        key={v.id}
                        onClick={() => {
                          setSelectedVisitId(v.id);
                          setActiveTab('visits');
                          setIsGlobalSearchOpen(false);
                        }}
                        className="cursor-pointer rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 transition hover:border-amber-500 hover:bg-slate-800/80 flex items-center justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-amber-400">{v.id}</span>
                            <span className="text-xs font-semibold text-slate-200">{v.locationName}</span>
                            <span className="text-[10px] text-slate-400">({v.status})</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-md">
                            {v.reason} • Técnico: {v.assignedTechnicianName}
                          </div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-slate-600" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Locations Section */}
              {results.locations.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Sedes & Activos ({results.locations.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {results.locations.map((loc) => (
                      <div
                        key={loc.id}
                        onClick={() => {
                          setActiveTab('locations');
                          setIsGlobalSearchOpen(false);
                        }}
                        className="cursor-pointer rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 transition hover:border-emerald-500 hover:bg-slate-800/80 flex items-center justify-between"
                      >
                        <div>
                          <span className="text-xs font-semibold text-slate-200">{loc.name}</span>
                          <div className="text-[11px] text-slate-500">{loc.address} • {loc.department}</div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-slate-600" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.employees.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <User className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Colaboradores ({results.employees.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {results.employees.map((employee) => (
                      <button
                        type="button"
                        key={employee.id}
                        onClick={() => {
                          writePreference('helpdesk_registry_selection', employee.id);
                          setActiveTab('registry');
                          setIsGlobalSearchOpen(false);
                          window.setTimeout(() => window.dispatchEvent(new CustomEvent('helpdesk:registry-select', { detail: { employeeId: employee.id } })), 0);
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-left transition hover:border-cyan-500 hover:bg-slate-800/80"
                      >
                        <div><b className="text-xs text-slate-200">{employee.name}</b><div className="mt-0.5 text-[11px] text-slate-500">{employee.idNumber} · {employee.email || 'Sin correo'} · {employee.assetIds.length} equipo(s)</div></div>
                        <ArrowRight className="h-4 w-4 text-slate-600" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.assets.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Building className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Equipos ({results.assets.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {results.assets.map((asset) => (
                      <button
                        type="button"
                        key={asset.id}
                        onClick={() => {
                          if (asset.employeeId) writePreference('helpdesk_registry_selection', `EMP-${asset.employeeId}`);
                          setActiveTab('registry');
                          setIsGlobalSearchOpen(false);
                          if (asset.employeeId) window.setTimeout(() => window.dispatchEvent(new CustomEvent('helpdesk:registry-select', { detail: { employeeId: `EMP-${asset.employeeId}` } })), 0);
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-left transition hover:border-emerald-500 hover:bg-slate-800/80"
                      >
                        <div><b className="text-xs text-slate-200">{[asset.code, asset.brand, asset.model].filter(Boolean).join(' · ')}</b><div className="mt-0.5 text-[11px] text-slate-500">{asset.assignedUser || 'Sin usuario'} · {asset.location || 'Sin ubicación'} · {asset.status}</div></div>
                        <ArrowRight className="h-4 w-4 text-slate-600" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Knowledge Base Section */}
              {results.articles.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
                    <span>Guías Técnicas ({results.articles.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {results.articles.map((art) => (
                      <div
                        key={art.id}
                        onClick={() => {
                          setActiveTab('knowledge');
                          setIsGlobalSearchOpen(false);
                        }}
                        className="cursor-pointer rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 transition hover:border-indigo-500 hover:bg-slate-800/80 flex items-center justify-between"
                      >
                        <div>
                          <span className="text-xs font-semibold text-slate-200">{art.title}</span>
                          <div className="text-[11px] text-slate-500">{art.category} • {art.steps.length} pasos</div>
                        </div>
                        <ArrowRight className="h-4 w-4 text-slate-600" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer shortcuts hint */}
        <div className="border-t border-slate-800 bg-slate-950/70 px-4 py-2 text-[10px] text-slate-500 flex items-center justify-between">
          <span>Presiona <kbd className="rounded border border-slate-700 bg-slate-900 px-1 font-mono">ESC</kbd> para cerrar</span>
          <span>Navegación instantánea en tiempo real</span>
        </div>
      </div>
    </div>
  );
};

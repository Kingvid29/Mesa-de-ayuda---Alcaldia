import React, { useEffect, useMemo, useState } from 'react';
import { readPreference, writePreference } from '../../lib/storage';
import { 
  X, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  Building, 
  MapPin, 
  Send, 
  Truck,
  Plus,
  Laptop,
  Search,
  UserCheck
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { useOperations } from '../../context/OperationsContext';
import { AssetRecord, EmployeeRecord, Priority, ServiceItem } from '../../types';
import { useDialog } from '../../lib/useDialog';
import { normalizeRegistrySearch, searchEmployees } from '../../lib/registry';

interface TicketLocationPrefill {
  locationId?: string;
  locationName: string;
  address?: string;
  department?: string;
  subject?: string;
  initialRequirement?: string;
  category?: string;
  priority?: Priority;
  requiresExternalVisit?: boolean;
}

const safePrefillText = (value: unknown, maxLength = 5000) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

export const NewTicketModal: React.FC = () => {
  const { 
    isNewTicketOpen, 
    setIsNewTicketOpen, 
    addTicket, 
    locations, 
    currentUser,
    setSelectedTicketId,
    employees,
    assets,
    registryStatus,
    registryError,
    loadRegistry,
  } = useHelpDesk();
  const { evaluateRules } = useOperations();
  const dialogRef = useDialog(isNewTicketOpen, () => setIsNewTicketOpen(false));

  const [subject, setSubject] = useState('');
  const [initialRequirement, setInitialRequirement] = useState('');
  const [applicantName, setApplicantName] = useState(currentUser.name);
  const [applicantEmail, setApplicantEmail] = useState(currentUser.email);
  const [affectedCollaborator, setAffectedCollaborator] = useState('');
  const [extension, setExtension] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedLocationId, setSelectedLocationId] = useState(locations[0]?.id || 'LOC-01');
  const [department, setDepartment] = useState(currentUser.department || '');
  const [category, setCategory] = useState('Hardware');
  const [priority, setPriority] = useState<Priority>('Media');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [employeeSearchOpen, setEmployeeSearchOpen] = useState(false);
  const [selectedCatalogService, setSelectedCatalogService] = useState<ServiceItem | null>(null);
  const [rulePreview, setRulePreview] = useState<ReturnType<typeof evaluateRules> | null>(null);
  const [locationPrefill, setLocationPrefill] = useState<TicketLocationPrefill | null>(null);

  // AI analysis states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationWarning, setValidationWarning] = useState<string | null>(null);
  const [aiDetection, setAiDetection] = useState<{
    requiresExternalVisit: boolean;
    aiVisitReason: string;
    suggestedCategory?: string;
    suggestedPriority?: Priority;
  } | null>(null);

  const selectedLoc = locations.find((l) => l.id === selectedLocationId) || locations[0];
  const selectedEmployee = employees.find((employee) => employee.id === selectedEmployeeId);
  const employeeAssets = useMemo(
    () => assets.filter((asset) => selectedEmployee?.assetIds.includes(asset.id)),
    [assets, selectedEmployee],
  );
  const selectedAsset = assets.find((asset) => asset.id === selectedAssetId);
  const employeeResults = useMemo(
    () => searchEmployees(employees, applicantName, 8),
    [applicantName, employees],
  );

  const applyRegistrySelection = (employee?: EmployeeRecord, asset?: AssetRecord) => {
    setSelectedEmployeeId(employee?.id || '');
    if (employee) {
      setApplicantName(employee.name);
      setApplicantEmail(employee.email);
      setAffectedCollaborator('');
    } else if (asset?.assignedUser) {
      setApplicantName(asset.assignedUser);
      setAffectedCollaborator(asset.assignedUser);
    }
    setSelectedAssetId(asset?.id || '');
    setDepartment(asset?.area || employee?.organizationalUnit || department);
    if (asset?.location) {
      const wanted = normalizeRegistrySearch(asset.location);
      const matchingLocation = locations.find((location) => {
        const candidate = normalizeRegistrySearch(`${location.name} ${location.tower} ${location.floor}`);
        return candidate.includes(wanted) || wanted.includes(normalizeRegistrySearch(location.name));
      });
      if (matchingLocation) setSelectedLocationId(matchingLocation.id);
    }
    setEmployeeSearchOpen(false);
  };

  useEffect(() => {
    if (isNewTicketOpen) void loadRegistry();
  }, [isNewTicketOpen, loadRegistry]);

  useEffect(() => {
    const onRegistryPrefill = (event: Event) => {
      const detail = (event as CustomEvent<{ employee?: EmployeeRecord; asset?: AssetRecord }>).detail;
      if (detail?.employee || detail?.asset) applyRegistrySelection(detail.employee, detail.asset);
    };
    window.addEventListener('helpdesk:registry-prefill', onRegistryPrefill);
    return () => window.removeEventListener('helpdesk:registry-prefill', onRegistryPrefill);
  }, [department]);

  useEffect(() => {
    const onTicketPrefill = (event: Event) => {
      const raw = (event as CustomEvent<Record<string, unknown>>).detail;
      const locationName = safePrefillText(raw?.locationName, 240);
      if (!locationName) return;

      const requestedCategory = safePrefillText(raw.category, 80).toLowerCase();
      const mappedCategory = requestedCategory.includes('red')
        ? 'Redes'
        : requestedCategory.includes('infraestructura') || requestedCategory.includes('energ')
          ? 'Infraestructura'
          : requestedCategory.includes('comunica') || requestedCategory.includes('telefon')
            ? 'Comunicaciones'
            : requestedCategory.includes('identidad') || requestedCategory.includes('acceso')
              ? 'Identidad y Accesos'
              : requestedCategory.includes('software')
                ? 'Software Corporativo'
                : requestedCategory.includes('audio')
                  ? 'Audiovisual'
                  : requestedCategory.includes('colabora') || requestedCategory.includes('correo')
                    ? 'Colaboración'
                    : 'Hardware';
      const requestedPriority = safePrefillText(raw.priority, 20);
      const normalizedPriority = ['Baja', 'Media', 'Alta', 'Crítica'].includes(requestedPriority)
        ? requestedPriority as Priority
        : undefined;
      const nextPrefill: TicketLocationPrefill = {
        locationId: safePrefillText(raw.locationId, 100) || undefined,
        locationName,
        address: safePrefillText(raw.address, 500) || undefined,
        department: safePrefillText(raw.department, 160) || undefined,
        subject: safePrefillText(raw.subject, 180) || undefined,
        initialRequirement: safePrefillText(raw.initialRequirement, 5000) || undefined,
        category: mappedCategory,
        priority: normalizedPriority,
        requiresExternalVisit: raw.requiresExternalVisit !== false,
      };
      setLocationPrefill(nextPrefill);
      if (nextPrefill.subject) setSubject(nextPrefill.subject);
      if (nextPrefill.initialRequirement) setInitialRequirement(nextPrefill.initialRequirement);
      if (nextPrefill.department) setDepartment(nextPrefill.department);
      if (nextPrefill.category) setCategory(nextPrefill.category);
      if (nextPrefill.priority) setPriority(nextPrefill.priority);
      if (nextPrefill.requiresExternalVisit) {
        setAiDetection({
          requiresExternalVisit: true,
          aiVisitReason: `Salida solicitada desde el mapa operativo para ${locationName}. Requiere validación humana antes de programar el traslado.`,
        });
      }
    };
    window.addEventListener('helpdesk:ticket-prefill', onTicketPrefill);
    return () => window.removeEventListener('helpdesk:ticket-prefill', onTicketPrefill);
  }, []);

  useEffect(() => {
    const applyService = (service: ServiceItem) => {
      setSelectedCatalogService(service);
      setSubject(service.name);
      setInitialRequirement(`Servicio solicitado: ${service.name}\n\nDetalle de la solicitud:\n`);
      setCategory(service.category);
    };
    const onService = (event: Event) => applyService((event as CustomEvent<ServiceItem>).detail);
    window.addEventListener('helpdesk:service-selected', onService);
    if (isNewTicketOpen) {
      try {
        const stored = readPreference('helpdesk_prefill_service');
        if (stored) {
          applyService(JSON.parse(stored));
          writePreference('helpdesk_prefill_service', null);
        }
      } catch {
        writePreference('helpdesk_prefill_service', null);
      }
    }
    return () => window.removeEventListener('helpdesk:service-selected', onService);
  }, [isNewTicketOpen]);

  if (!isNewTicketOpen) return null;

  const handleAiAnalyze = async () => {
    if (!initialRequirement.trim() || !subject.trim()) {
      setValidationWarning('Completa asunto y descripción para evaluar la solicitud.');
      setTimeout(() => setValidationWarning(null), 4000);
      return;
    }
    setValidationWarning(null);

    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/ai/analyze-ticket', {
        signal: AbortSignal.timeout(30000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          initialRequirement,
          location: locationPrefill?.locationName || selectedLoc?.name,
        }),
      });
      if (!res.ok) throw new Error('No se pudo analizar la solicitud');
      const data = await res.json();
      setAiDetection({
        requiresExternalVisit: !!data.requiresExternalVisit,
        aiVisitReason: data.aiVisitReason || 'Análisis completado por IA.',
        suggestedCategory: data.category,
        suggestedPriority: data.priority,
      });

      if (data.category) setCategory(data.category);
      if (data.priority) setPriority(data.priority);
    } catch {
      // Offline heuristic fallback
      const text = `${subject} ${initialRequirement}`.toLowerCase();
      const needsVisit = ['impresora', 'cable', 'pantalla', 'tv', 'switch', 'quemado', 'roto', 'instal'].some((k) =>
        text.includes(k)
      );
      setAiDetection({
        requiresExternalVisit: needsVisit,
        aiVisitReason: needsVisit
          ? 'Términos de instalación física o falla de hardware en sede detectados. Sugerido traslado técnico.'
          : 'Sin indicadores físicos concluyentes. Se requiere evaluación humana antes de decidir.',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !initialRequirement.trim()) return;

    const effectiveLocationName = selectedAsset?.location || locationPrefill?.locationName || selectedLoc?.name || 'Ubicación por confirmar';
    const automation = evaluateRules({ subject, initialRequirement, category, locationName: effectiveLocationName });
    const effectiveCategory = automation.category || category;
    const effectivePriority = automation.priority || priority;
    const newTicket = addTicket({
      subject,
      initialRequirement,
      applicantName,
      applicantEmail,
      affectedCollaborator: affectedCollaborator || applicantName,
      extension,
      phone,
      locationId: selectedAsset?.location ? '' : locationPrefill?.locationId || selectedLoc?.id,
      locationName: effectiveLocationName,
      address: selectedAsset?.location ? '' : locationPrefill?.address || selectedLoc?.address,
      department,
      category: effectiveCategory,
      priority: effectivePriority,
      status: automation.approver ? 'Esperando aprobación' : 'Nuevo',
      ticketType: selectedCatalogService?.type || 'Incidente',
      service: selectedCatalogService?.name || 'Soporte General',
      assignedGroup: automation.group || selectedCatalogService?.responsibleGroup,
      requesterEmployeeId: selectedEmployee?.id,
      requesterIdNumber: selectedEmployee?.idNumber,
      asset: selectedAsset ? [selectedAsset.code, selectedAsset.brand, selectedAsset.model].filter(Boolean).join(' · ') : '',
      assetId: selectedAsset?.id,
      assetLocation: selectedAsset?.location,
      assetSnapshot: selectedAsset ? {
        code: selectedAsset.code,
        type: selectedAsset.type,
        brand: selectedAsset.brand,
        model: selectedAsset.model,
        serialNumber: selectedAsset.serialNumber,
        hostname: selectedAsset.hostname,
      } : undefined,
      approval: automation.approver ? {
        required: true,
        status: 'pending',
        kind: 'authorization',
        approverName: automation.approver,
        approverEmail: automation.approverEmail || '',
        requestedBy: currentUser.name,
        requestedAt: new Date().toISOString(),
      } : undefined,
      slaStatus: automation.approver ? 'Pausado' : 'Dentro',
      possibleExternalVisit: aiDetection?.requiresExternalVisit || false,
      aiVisitReason: aiDetection?.aiVisitReason || null,
      externalVisitStatus: aiDetection?.requiresExternalVisit ? 'Sugerida por IA' : 'No requerida',
      source: 'Manual',
      sourceChannel: 'Portal',
    });

    setIsNewTicketOpen(false);
    setLocationPrefill(null);
    setSelectedTicketId(newTicket.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Registrar nuevo ticket" tabIndex={-1} className="flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/70 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-white">
              Registrar Nuevo Ticket de Soporte
            </h2>
            <p className="text-xs text-slate-400">
              Ingresa todos los datos requeridos por la Mesa de Ayuda TI.
            </p>
          </div>

          <button
            onClick={() => setIsNewTicketOpen(false)}
            className="rounded-xl border border-slate-700 bg-slate-800 p-1.5 text-slate-400 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Asunto & AI Analysis */}
          {locationPrefill && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <b className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> Sede seleccionada desde Salidas técnicas</b>
                  <p className="mt-1 text-[11px] text-amber-100/80">{locationPrefill.locationName}{locationPrefill.address ? ` · ${locationPrefill.address}` : ''}</p>
                </div>
                <button type="button" onClick={() => setLocationPrefill(null)} className="text-[10px] font-semibold text-amber-200 hover:text-white">Cambiar sede</button>
              </div>
            </div>
          )}
          {selectedCatalogService && (
            <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-blue-200">
              <div className="flex items-center justify-between gap-3"><b>{selectedCatalogService.id} · {selectedCatalogService.name}</b><button type="button" onClick={() => setSelectedCatalogService(null)} className="text-[10px] text-blue-400 hover:text-white">Quitar servicio</button></div>
              <p className="mt-1 text-[10px] text-blue-200/70">{selectedCatalogService.description}</p>
            </div>
          )}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Asunto del Requerimiento *
              </label>
              <button
                type="button"
                onClick={handleAiAnalyze}
                disabled={isAnalyzing}
                className="flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition disabled:opacity-50"
              >
                <Sparkles className={`h-3.5 w-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                <span>{isAnalyzing ? 'Evaluando...' : 'Analizar Salida con IA'}</span>
              </button>
            </div>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ej: Falla en impresora Zebra térmica de despacho / Punto de red dañado en Piso 14"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
            {validationWarning && (
              <p className="mt-1.5 text-xs text-amber-400 font-medium">
                ⚠️ {validationWarning}
              </p>
            )}
          </div>

          {/* Requerimiento Inicial */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">
              Descripción Detallada del Requerimiento *
            </label>
            <textarea
              required
              rows={4}
              value={initialRequirement}
              onChange={(e) => setInitialRequirement(e.target.value)}
              placeholder="Explica qué ocurre, desde cuándo, si el usuario tiene trabajo bloqueado o si requiere herramientas presenciales..."
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-3 text-xs text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:outline-none leading-relaxed"
            />
          </div>

          {/* AI Banner if analyzed */}
          {aiDetection && (
            <div
              className={`rounded-2xl border p-3.5 text-xs transition ${
                aiDetection.requiresExternalVisit
                  ? 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                  : 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2 font-bold mb-1">
                {aiDetection.requiresExternalVisit ? (
                  <>
                    <Truck className="h-4 w-4 text-amber-400" />
                    <span className="text-amber-300">
                      IA Detectó Posible Salida Técnica Requerida
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span className="text-emerald-300">
                      IA: Gestión Remota Sugerida
                    </span>
                  </>
                )}
              </div>
              <p className="text-[11px] leading-relaxed opacity-90">
                {aiDetection.aiVisitReason}
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><b className="text-xs text-slate-200">Reglas automáticas</b><p className="text-[10px] text-slate-500">Prueba clasificación, grupo, prioridad y aprobación antes de crear.</p></div>
              <button type="button" onClick={() => setRulePreview(evaluateRules({ subject, initialRequirement, category, locationName: locationPrefill?.locationName || selectedLoc?.name }))} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-[10px] font-semibold text-slate-300 hover:bg-slate-700">Evaluar reglas</button>
            </div>
            {rulePreview && <div className="mt-2 rounded-xl border border-blue-500/20 bg-blue-500/5 p-2 text-[10px] text-blue-200">{rulePreview.matches.length} regla(s): categoría {rulePreview.category || 'sin cambio'} · grupo {rulePreview.group || 'sin cambio'} · prioridad {rulePreview.priority || 'sin cambio'} · aprobación {rulePreview.approver || 'no requerida'}.</div>}
          </div>

          {/* Solicitante, Colaborador, Extensión, Correo */}
          <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
            <div className="relative">
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Buscar colaborador *
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="search"
                  required
                  value={applicantName}
                  onFocus={() => setEmployeeSearchOpen(true)}
                  onChange={(e) => {
                    setApplicantName(e.target.value);
                    setSelectedEmployeeId('');
                    setSelectedAssetId('');
                    setEmployeeSearchOpen(true);
                  }}
                  placeholder="Nombre, cédula o correo institucional"
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>
              {employeeSearchOpen && applicantName.trim().length >= 2 && (
                <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-950 p-1 shadow-2xl">
                  {registryStatus === 'loading' ? <p className="p-3 text-xs text-slate-400">Cargando directorio…</p> : employeeResults.length === 0 ? <p className="p-3 text-xs text-slate-400">No se encontró el colaborador. Puedes continuar con entrada manual.</p> : employeeResults.map((employee) => (
                    <button
                      type="button"
                      key={employee.id}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => applyRegistrySelection(employee)}
                      className="w-full rounded-lg px-3 py-2 text-left hover:bg-slate-800"
                    >
                      <b className="block text-sm text-slate-100">{employee.name}</b>
                      <small className="text-xs text-slate-400">{employee.idNumber} · {employee.email || 'Sin correo'} · {employee.assetIds.length} equipo(s)</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Colaborador Afectado (si es diferente)
              </label>
              <input
                type="text"
                value={affectedCollaborator}
                onChange={(e) => setAffectedCollaborator(e.target.value)}
                placeholder="Mismo solicitante"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Correo Electrónico {selectedEmployee?.email ? '*' : '(si está disponible)'}
              </label>
              <input
                type="email"
                required={!selectedEmployee}
                value={applicantEmail}
                onChange={(e) => setApplicantEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Extensión
                </label>
                <input
                  type="text"
                  value={extension}
                  onChange={(e) => setExtension(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  Teléfono
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {(selectedEmployee || registryError) && (
            <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4">
              {registryError ? <p className="text-sm text-amber-300">{registryError} Puedes completar el ticket manualmente.</p> : selectedEmployee && (
                <div className="grid gap-4 sm:grid-cols-[1fr_1.2fr]">
                  <div className="flex items-start gap-3">
                    <span className="rounded-xl bg-cyan-500/15 p-2 text-cyan-300"><UserCheck className="h-5 w-5" /></span>
                    <div>
                      <b className="block text-sm text-slate-100">Colaborador verificado</b>
                      <p className="mt-1 text-xs text-slate-400">Cédula {selectedEmployee.idNumber}</p>
                      <p className="text-xs text-slate-400">{selectedEmployee.organizationalUnit || 'Dirección no registrada'}</p>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">Equipo afectado</label>
                    <div className="relative">
                      <Laptop className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                      <select
                        value={selectedAssetId}
                        onChange={(event) => {
                          const nextId = event.target.value;
                          setSelectedAssetId(nextId);
                          const next = assets.find((asset) => asset.id === nextId);
                          if (next?.area) setDepartment(next.area);
                        }}
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="">Sin equipo específico</option>
                        {employeeAssets.map((asset) => <option key={asset.id} value={asset.id}>{[asset.code, asset.brand, asset.model, asset.type].filter(Boolean).join(' · ')}</option>)}
                      </select>
                    </div>
                    {selectedAsset && <p className="mt-2 text-xs text-slate-400">Estado: <b className={selectedAsset.status === 'Operativo' ? 'text-emerald-300' : 'text-rose-300'}>{selectedAsset.status}</b> · Ubicación: {selectedAsset.location || 'No registrada'}{selectedAsset.serialNumber ? ` · Serie: ${selectedAsset.serialNumber}` : ''}</p>}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Sede, Departamento, Categoría, Prioridad */}
          <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Ubicación / Sede *
              </label>
              <select
                value={locationPrefill ? '__technical_site__' : selectedLocationId}
                onChange={(e) => {
                  if (e.target.value === '__technical_site__') return;
                  setLocationPrefill(null);
                  setSelectedLocationId(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                {locationPrefill && <option value="__technical_site__">{locationPrefill.locationName}</option>}
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.department})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Departamento *
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Categoría *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="Hardware">Hardware</option>
                <option value="Redes">Redes</option>
                <option value="Infraestructura">Infraestructura</option>
                <option value="Comunicaciones">Comunicaciones</option>
                <option value="Colaboración">Colaboración</option>
                <option value="Software Corporativo">Software Corporativo</option>
                <option value="Audiovisual">Audiovisual</option>
                <option value="Identidad y Accesos">Identidad y Accesos</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Prioridad *
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="Baja">Baja</option>
                <option value="Media">Media</option>
                <option value="Alta">Alta</option>
                <option value="Crítica">Crítica</option>
              </select>
            </div>
          </div>

          {/* Footer Submit */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsNewTicketOpen(false)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition"
            >
              <Send className="h-4 w-4" />
              <span>Crear Ticket</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

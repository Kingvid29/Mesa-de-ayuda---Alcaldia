import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, MailPlus, Paperclip, Workflow } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { useOperations } from '../../context/OperationsContext';
import { AssetRecord, EmployeeRecord, Priority } from '../../types';
import { employeeAssets, findEmployeeByEmail, formatRegistryAsset } from '../../lib/registry';

type ResolvedPerson = {
  name: string;
  extension: string;
  location: string;
  department: string;
  asset: string;
  employee?: EmployeeRecord;
  assetRecord?: AssetRecord;
};

const demoInventory: Record<string, ResolvedPerson> = {
  'mariana.gil@empresa.com': { name: 'Mariana Gil', extension: '245', location: 'Sede Central - Torre Empresarial', department: 'Contabilidad y Finanzas', asset: 'A-079888 · Lenovo' },
  'pedro.gomez@empresa.com': { name: 'Persona Demo 3', extension: '312', location: 'Sede Norte - Complejo Financiero', department: 'Tesorería', asset: 'A-082111 · Dell' },
  'carlos.samaniego@empresa.com': { name: 'Persona Demo 4', extension: '408', location: 'Planta Industrial - Zona Franca', department: 'Operaciones', asset: 'A-091420 · HP' },
};

function classify(subject: string, body: string) {
  const text = `${subject} ${body}`.toLowerCase();
  if (/impres|zebra/.test(text)) return { category: 'Hardware', service: 'Impresoras y Multifuncionales', priority: 'Media' as Priority };
  if (/internet|red|wifi|switch|cable/.test(text)) return { category: 'Infraestructura', service: 'Cableado Estructurado y Red Física', priority: /caída|todos|urgente/.test(text) ? 'Alta' as Priority : 'Media' as Priority };
  if (/outlook|correo|m365/.test(text)) return { category: 'Colaboración', service: 'Correo Institucional (Outlook / M365)', priority: 'Media' as Priority };
  if (/contraseña|cuenta|acceso|ari|rol/.test(text)) return { category: 'Identidad y Accesos', service: 'Active Directory & Cuentas', priority: 'Media' as Priority };
  if (/teléfono|telefono|extensión|extension/.test(text)) return { category: 'Comunicaciones', service: 'Telefonía IP y Comunicaciones', priority: 'Media' as Priority };
  return { category: 'Hardware', service: 'Soporte General', priority: 'Media' as Priority };
}

export const EmailAutomationSimulator: React.FC = () => {
  const {
    tickets,
    addTicket,
    setSelectedTicketId,
    currentUser,
    employees,
    assets,
    registryStatus,
    loadRegistry,
  } = useHelpDesk();
  const { addTicketMessage, evaluateRules } = useOperations();
  const [from, setFrom] = useState('mariana.gil@empresa.com');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('No puedo imprimir');
  const [body, setBody] = useState('Buenos días, desde mi computadora no puedo imprimir. La impresora aparece desconectada.');
  const [files, setFiles] = useState<File[]>([]);
  const [logs, setLogs] = useState<string[]>(['Esperando correo entrante...']);
  const [result, setResult] = useState<{ ticketId: string; mode: 'created' | 'reply'; unknown: boolean } | null>(null);

  useEffect(() => { void loadRegistry(); }, [loadRegistry]);

  useEffect(() => {
    if (registryStatus !== 'ready' || from !== 'mariana.gil@empresa.com') return;
    const sample = employees.find((employee) => employee.email && employee.assetIds.length > 0)
      || employees.find((employee) => employee.email);
    if (sample?.email) setFrom(sample.email);
  }, [employees, from, registryStatus]);

  const resolvePerson = (): ResolvedPerson | undefined => {
    const normalizedEmail = from.trim().toLowerCase();
    const employee = findEmployeeByEmail(employees, normalizedEmail);
    if (employee) {
      const assetRecord = employeeAssets(employee, assets)[0];
      return {
        name: employee.name,
        extension: 'Por confirmar',
        location: assetRecord?.location || 'Ubicación por confirmar',
        department: assetRecord?.area || employee.organizationalUnit || 'Por confirmar',
        asset: formatRegistryAsset(assetRecord),
        employee,
        assetRecord,
      };
    }
    return demoInventory[normalizedEmail];
  };

  const process = () => {
    if (!subject.trim() || !body.trim()) return;
    const person = resolvePerson();
    const existingId = `${subject} ${body}`.match(/TK-\d+/i)?.[0].toUpperCase();
    const existing = existingId ? tickets.find((ticket) => ticket.id.toUpperCase() === existingId) : undefined;
    if (existing) {
      addTicketMessage(existing.id, body, 'reply', false, files);
      setLogs(['1. Correo recibido por el buzón de soporte.', `2. Se detectó el identificador ${existing.id}.`, '3. El mensaje se agregó a la conversación existente.', '4. Los adjuntos quedaron asociados al mensaje.', '5. Se generó una alerta para el técnico asignado.', '6. No se creó un ticket duplicado.']);
      setResult({ ticketId: existing.id, mode: 'reply', unknown: !person });
      return;
    }

    const basic = classify(subject, body);
    const automation = evaluateRules({ subject, initialRequirement: body, category: basic.category, locationName: person?.location || 'Por confirmar' });
    const physical = /instalar|montar|cable|switch|quemad|roto|impres|pantalla|zebra|rack|poe/.test(`${subject} ${body}`.toLowerCase());
    const approverEmail = cc.split(/[;,]/).map((item) => item.trim()).find(Boolean) || '';
    const assetRecord = person?.assetRecord;
    const ticket = addTicket({
      subject,
      initialRequirement: body,
      applicantName: person?.name || from.split('@')[0],
      applicantEmail: from,
      affectedCollaborator: person?.name || 'Usuario por identificar',
      extension: person?.extension || 'Por confirmar',
      locationName: person?.location || 'Ubicación por confirmar',
      department: person?.department || 'Por confirmar',
      asset: person?.asset || '',
      requesterEmployeeId: person?.employee?.id,
      requesterIdNumber: person?.employee?.idNumber,
      assetId: assetRecord?.id,
      assetLocation: assetRecord?.location,
      assetSnapshot: assetRecord ? {
        code: assetRecord.code,
        type: assetRecord.type,
        brand: assetRecord.brand,
        model: assetRecord.model,
        serialNumber: assetRecord.serialNumber,
        hostname: assetRecord.hostname,
      } : undefined,
      category: automation.category || basic.category,
      service: basic.service,
      priority: automation.priority || basic.priority,
      assignedGroup: automation.group,
      status: automation.approver || approverEmail ? 'Esperando aprobación' : 'Nuevo',
      approval: automation.approver || approverEmail ? { required: true, status: 'pending', kind: 'authorization', approverName: automation.approver || approverEmail.split('@')[0], approverEmail: automation.approverEmail || approverEmail, requestedBy: currentUser.name, requestedAt: new Date().toISOString() } : undefined,
      slaStatus: automation.approver || approverEmail ? 'Pausado' : 'Dentro',
      possibleExternalVisit: physical,
      aiVisitReason: physical ? 'La descripción contiene una intervención física, daño de hardware o necesidad de herramientas en sitio.' : null,
      attachments: files.map((file) => ({ id: `ATT-${Date.now()}-${file.name}`, name: file.name, size: `${Math.ceil(file.size / 1024)} KB`, type: file.type })),
      source: 'Correo Outlook (Graph API)',
      sourceChannel: 'Correo',
      participants: [
        { name: person?.name || from, email: from, type: 'from' },
        { name: 'Mesa de Ayuda', email: 'soporte.ti@empresa.com', type: 'to' },
        ...cc.split(/[;,]/).map((email) => email.trim()).filter(Boolean).map((email) => ({ name: email.split('@')[0], email, type: 'cc' as const, approver: true })),
      ],
    });
    setLogs(['1. Correo recibido por Microsoft 365.', `2. Remitente ${person ? 'identificado en el directorio' : 'no encontrado; marcado para completar datos'}.`, `3. Inventario ${person?.asset ? `consultado: ${person.asset}` : 'sin equipo vinculado'}.`, `4. Clasificación: ${automation.category || basic.category} · ${automation.group || 'Soporte Técnico'}.`, `5. Ticket ${ticket.id} creado sin intervención manual.`, '6. Respuesta de confirmación preparada para el usuario.']);
    setResult({ ticketId: ticket.id, mode: 'created', unknown: !person });
  };

  return <section className="rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-950/30 to-slate-900 p-5 shadow-xl">
    <div className="mb-4 flex items-center gap-2"><Workflow className="h-4 w-4 text-indigo-400" /><div><h2 className="text-sm font-bold text-white">Simulador de automatización por correo</h2><p className="text-[10px] text-slate-500">Identifica usuario, consulta inventario, clasifica, crea o actualiza el ticket y responde.</p></div></div>
    <div className="mb-5 flex items-center gap-2 overflow-x-auto">{['Correo recibido', 'Identificar usuario', 'Inventario', 'Clasificar', 'Crear ticket', 'Responder'].map((step, index) => <React.Fragment key={step}><span className="whitespace-nowrap rounded-full border border-indigo-500/20 bg-indigo-500/5 px-2 py-1 text-[9px] text-indigo-300"><b>{index + 1}</b> {step}</span>{index < 5 && <ArrowRight className="h-3 w-3 shrink-0 text-slate-700" />}</React.Fragment>)}</div>
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><input list="registry-email-options" type="email" value={from} onChange={(event) => setFrom(event.target.value)} placeholder="Correo del remitente" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300" /><datalist id="registry-email-options">{employees.filter((employee) => employee.email).map((employee) => <option key={employee.id} value={employee.email}>{employee.name}</option>)}</datalist></div>
          <input value={cc} onChange={(event) => setCc(event.target.value)} placeholder="CC / aprobador (opcional)" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300" />
        </div>
        <input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Asunto" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300" />
        <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={4} placeholder="Mensaje" className="w-full resize-none rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-slate-300" />
        <div className="flex flex-wrap items-center justify-between gap-2"><label className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[10px] text-slate-400"><Paperclip className="mr-1 inline h-3.5 w-3.5" /> {files.length ? `${files.length} adjunto(s)` : 'Adjuntar'}<input type="file" multiple className="hidden" onChange={(event) => setFiles(Array.from(event.target.files || []))} /></label><button type="button" onClick={process} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"><MailPlus className="mr-1 inline h-4 w-4" /> Procesar correo</button></div>
      </div>
      <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4"><h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Registro del proceso</h3><div className="mt-3 space-y-2">{logs.map((log, index) => <div key={`${log}-${index}`} className="flex gap-2 text-[10px] text-slate-400"><CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${index === 0 && !result ? 'text-slate-600' : 'text-emerald-400'}`} />{log}</div>)}</div>{result && <button type="button" onClick={() => setSelectedTicketId(result.ticketId)} className="mt-4 w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-left text-[10px] text-emerald-300"><b>{result.mode === 'created' ? 'Ticket creado' : 'Respuesta agregada'}: {result.ticketId}</b><span className="mt-1 block">{result.unknown ? 'Faltan datos del remitente.' : 'Procesamiento completado.'} Abrir detalle →</span></button>}</div>
    </div>
  </section>;
};

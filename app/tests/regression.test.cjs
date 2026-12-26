const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Module = require('node:module');
const { EventEmitter } = require('node:events');
const ts = require('typescript');

// Transpile the real pure modules in memory; no build artifacts or browser required.
const root = path.resolve(__dirname, '..');
const cache = new Map();
function loadTS(relative) {
  const filename = path.resolve(root, relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const mod = new Module(filename, module); cache.set(filename, mod);
  mod.filename = filename; mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const nativeRequire = mod.require.bind(mod);
  mod.require = id => id.startsWith('.') ? loadTS(path.resolve(path.dirname(filename), id.endsWith('.ts') ? id : `${id}.ts`)) : nativeRequire(id);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
  return mod.exports;
}
const policy = loadTS('src/lib/ticketPolicy.ts');
const metrics = loadTS('src/lib/metrics.ts');
const { csvCell } = loadTS('src/lib/csv.ts');
const { localAssistantReply } = loadTS('server/localAssistant.ts');
const { checkLocalRequest } = loadTS('server/requestPolicy.ts');
const aiEngine = loadTS('src/lib/aiEngine.ts');
const registrySearch = loadTS('src/lib/registry.ts');
const privatePath = file => path.join(root, '.local-data', file);
const registryPath = privatePath('registry-2026-09-10.json');
const registryDataset = fs.existsSync(registryPath) ? JSON.parse(fs.readFileSync(registryPath, 'utf8')) : null;
const needsRegistry = { skip: !registryDataset && 'Requiere el directorio privado' };
const needsOperations = { skip: !fs.existsSync(privatePath('salidas-tecnicas-operativo.html')) && 'Requiere el mapa operativo privado' };
const needsSites = { skip: !fs.existsSync(privatePath('technical-sites-2026-09-10.json')) && 'Requiere el catálogo privado' };
const baseTicket = () => ({ id: 'TK-42', ticketNumber: 42, status: 'En Proceso', priority: 'Media', assignedTechnicianName: 'Ana', assignedTechnicianId: 'tech-1', diagnosis: '', solutionApplied: '', history: [], messages: [], createdAt: '2026-09-06T08:00:00', dueDate: '2026-09-06T17:00:00', slaStatus: 'Dentro' });
const tech = { id: 'u1', name: 'Ana', email: 'ana@test.invalid', active: true, role: 'Técnico' };
const supervisor = { ...tech, id: 'u2', name: 'Coordinador', role: 'Supervisor' };
const proposed = () => ({ ...baseTicket(), status: 'Resuelto', solutionApplied: 'Comprobación documentada', approval: { kind: 'solution', status: 'pending', approverName: 'Supervisor', approverEmail: '', requestedAt: '2026-09-06T14:00:00' } });

test('técnico no cambia prioridad, estado ni asignación al documentar diagnóstico', () => {
  assert.deepEqual(policy.prepareTicketUpdate(baseTicket(), { diagnosis: 'Diagnóstico', status: 'Cerrado', priority: 'Crítica', assignedTechnicianName: 'Otra persona' }, tech), { diagnosis: 'Diagnóstico' });
});
test('técnico no modifica otro expediente', () => assert.equal(policy.prepareTicketUpdate({ ...baseTicket(), assignedTechnicianName: 'Luis' }, { diagnosis: 'x' }, tech), null));
test('usuario final e inactivo no ejecutan actualizaciones administrativas', () => {
  assert.equal(policy.prepareTicketUpdate(baseTicket(), { priority: 'Alta' }, { ...tech, role: 'Usuario' }), null);
  assert.equal(policy.prepareTicketUpdate(baseTicket(), { priority: 'Alta' }, { ...supervisor, active: false }), null);
});
test('solución técnica se normaliza a revisión pendiente, no cierre definitivo', () => {
  const next = policy.prepareTicketUpdate(baseTicket(), { status: 'Cerrado', solutionApplied: 'Reparación verificada', approval: { kind: 'solution', status: 'pending' } }, tech);
  assert.equal(next.approval.status, 'pending'); assert.equal(next.status, 'Resuelto');
  assert.equal(policy.isDefinitivelyResolved({ ...baseTicket(), ...next }), false);
});
test('técnico no aprueba su propia solución ni la edita durante revisión', () => {
  assert.equal(policy.prepareTicketUpdate(proposed(), { approval: { status: 'approved' } }, tech), null);
  assert.equal(policy.prepareTicketUpdate(proposed(), { solutionApplied: 'Sustitución posterior' }, tech), null);
});
test('supervisor aprueba y cierra; rechazo devuelve a atención', () => {
  const approved = policy.prepareTicketUpdate(proposed(), { approval: { status: 'approved' } }, supervisor);
  assert.equal(approved.status, 'Cerrado'); assert.equal(approved.approval.approvedBy, 'Coordinador');
  assert.equal(policy.isDefinitivelyResolved({ ...proposed(), ...approved }), true);
  assert.equal(policy.prepareTicketUpdate(proposed(), { approval: { status: 'rejected' } }, supervisor).status, 'En Proceso');
});
test('no se cierra sin solución, ni se altera la identidad del expediente', () => {
  assert.equal(policy.prepareTicketUpdate(baseTicket(), { status: 'Cerrado' }, supervisor), null);
  assert.deepEqual(policy.prepareTicketUpdate(baseTicket(), { id: 'otro', history: [], diagnosis: 'x' }, supervisor), { diagnosis: 'x' });
});
test('autorizaciones respetan al supervisor destinatario', () => {
  const ticket = { ...proposed(), approval: { kind: 'authorization', status: 'pending', approverName: 'Otro', approverEmail: 'otro@test.invalid' } };
  assert.equal(policy.canReviewApproval(ticket, supervisor), false);
  assert.equal(policy.canReviewApproval(ticket, { ...supervisor, role: 'Administrador' }), true);
});
test('19 recibidos y atendidos: 100% operativo; 3 seguimientos, 16 definitivos', () => {
  const records = Array.from({ length: 19 }, (_, i) => ({ ...baseTicket(), id: `TK-${i}`, ...(i < 16 ? { status: 'Cerrado', closedAt: '2026-09-06T14:00:00' } : { tracking: true, followUp: { closedAt: '2026-09-06T15:00:00', nextDate: '2026-09-07' } }) }));
  assert.deepEqual(metrics.operationalSummary(records, '2026-09-06'), { received: 19, attended: 19, completion: 100, followUp: 3, awaitingReview: 0, definitive: 16 });
});
test('solución pendiente acredita atención, pero una solicitud de autorización sola no', () => {
  assert.equal(metrics.operationalSummary([proposed()], '2026-09-06').attended, 1);
  const row = proposed(); row.approval.kind = 'authorization';
  assert.equal(metrics.operationalSummary([row], '2026-09-06').attended, 0);
});
test('con cero casos no hay porcentajes ni contadores ficticios', () => {
  assert.equal(metrics.operationalSummary([]).completion, null);
  assert.equal(metrics.slaSummary([]).percent, null);
  assert.equal(metrics.dashboardStats([], []).resolvedToday, 0);
  assert.equal(metrics.dashboardStats([], []).completedVisits, 0);
});
test('SLA vencido no se confunde con cierre operativo o pausa', () => {
  const now = new Date('2026-09-06T19:00:00').getTime();
  assert.equal(metrics.isOverdue({ ...baseTicket(), tracking: true }, now), true);
  assert.equal(metrics.isOverdue({ ...baseTicket(), slaStatus: 'Pausado' }, now), false);
  assert.equal(metrics.slaSummary([{ ...baseTicket(), status: 'Cerrado', closedAt: '2026-09-06T18:00:00' }], now).percent, 0);
});
test('fechas de calendario no se desplazan por UTC', () => {
  assert.equal(metrics.localDay('2026-09-06'), '2026-09-06'); assert.equal(metrics.localDay('inválida'), '');
});
test('la siguiente jornada no borra la atención de jornadas anteriores', () => {
  const row = { ...baseTicket(), operationalEvents: [{ at: '2026-09-06T16:00:00', kind: 'followup' }], followUp: { closedAt: '2026-09-07T16:00:00' } };
  assert.equal(metrics.wasAttendedOn(row, '2026-09-06'), true);
  assert.equal(metrics.wasAttendedOn(row, '2026-09-07'), true);
  assert.equal(metrics.operationalSummary([row], '2026-09-06').completion, 100);
});
test('CSV neutraliza fórmulas, conserva números y escapa comillas', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell(' +1+1'), '"\' +1+1"');
  assert.equal(csvCell(-7), '"-7"'); assert.equal(csvCell('Texto, normal'), '"Texto, normal"');
});
test('directorio institucional conserva conteos y relaciones verificables', needsRegistry, () => {
  assert.equal(registryDataset.employees.length, 3540);
  assert.equal(registryDataset.assets.length, 1173);
  assert.equal(registryDataset.stats.linkedAssets, 721);
  const assets = new Map(registryDataset.assets.map(asset => [asset.id, asset]));
  for (const employee of registryDataset.employees) {
    for (const assetId of employee.assetIds) {
      assert.equal(assets.get(assetId)?.employeeId, employee.idNumber);
    }
  }
});
test('directorio no publica datos personales innecesarios y permite buscar por cédula', needsRegistry, () => {
  const forbidden = ['salary', 'salario', 'age', 'edad', 'birthDate', 'fechaNacimiento', 'sex', 'sexo'];
  for (const employee of registryDataset.employees.slice(0, 25)) {
    for (const key of forbidden) assert.equal(Object.prototype.hasOwnProperty.call(employee, key), false);
  }
  const employee = registryDataset.employees.find(item => item.idNumber && item.idNumber.length >= 2);
  assert.ok(employee);
  assert.equal(registrySearch.searchEmployees(registryDataset.employees, employee.idNumber, 3)[0].idNumber, employee.idNumber);
});
test('asistente local no inventa tickets ni procedimientos', () => {
  const text = localAssistantReply('impresora', {});
  assert.ok(text.includes('Modo local')); assert.ok(!text.includes('TK-1042')); assert.ok(!text.includes('Pause + Feed'));
  assert.ok(localAssistantReply('TK-42', { ticketsSnippet: [{ id: 'TK-42', subject: 'Caso real', status: 'Nuevo' }] }).includes('Caso real'));
});
test('motor IA clasifica categorías institucionales frecuentes', () => {
  assert.deepEqual(aiEngine.classifySupportText('Error en ARI', 'No puedo registrar mis vacaciones'), { category: 'ARI', service: 'Sistema ARI (Recursos Humanos)' });
  assert.deepEqual(aiEngine.classifySupportText('Impresora detenida', 'La Zebra no imprime'), { category: 'Impresoras', service: 'Impresoras y Multifuncionales' });
});
test('motor IA distingue atención remota y solicita datos faltantes', () => {
  const email = { id: 'e1', conversationId: 'c1', fromName: 'María', fromEmail: 'maria@test.invalid', subject: 'No puedo entrar a Outlook', body: 'El acceso al correo presenta un error.', receivedAt: '2026-09-08', processed: false, hasAttachments: false };
  const result = aiEngine.analyzeSupportEmail(email, [], [], [], []);
  assert.equal(result.requiresExternalVisit, false);
  assert.equal(result.category, 'Correo');
  assert.ok(result.missingFields.includes('ubicación o sede'));
  assert.ok(result.clarificationDraft.includes('Ubicación o sede'));
});
test('motor IA recomienda por disponibilidad, especialidad y carga', () => {
  const base = { email: '', phone: '', avatar: '', pendingVisitsCount: 0, rating: 4.8, resolvedTicketsThisMonth: 1 };
  const available = { ...base, id: 'a', name: 'Ana', status: 'Disponible', specialties: ['Impresoras Multifuncionales'], activeTicketsCount: 1 };
  const busy = { ...base, id: 'b', name: 'Bruno', status: 'En atención', specialties: ['Impresoras Multifuncionales'], activeTicketsCount: 8 };
  assert.equal(aiEngine.recommendTechnician([busy, available], 'Impresoras', 'Impresoras y Multifuncionales', 'Sede Norte').id, 'a');
});
test('API local rechaza LAN, origen cruzado y tipo de contenido incorrecto', () => {
  const request = { method: 'POST', socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'localhost:3000', 'content-type': 'application/json' } };
  assert.equal(checkLocalRequest(request), null);
  assert.equal(checkLocalRequest({ ...request, socket: { remoteAddress: '192.0.2.1' } }).status, 403);
  assert.equal(checkLocalRequest({ ...request, headers: { ...request.headers, origin: 'https://untrusted.invalid' } }).status, 403);
  assert.equal(checkLocalRequest({ ...request, headers: { host: 'localhost:3000' } }).status, 415);
});
test('API limita consultas por minuto', () => {
  const request = { method: 'POST', socket: { remoteAddress: '::1' }, headers: { host: 'localhost:3000', 'content-type': 'application/json' } };
  for (let i = 0; i < 20; i++) assert.equal(checkLocalRequest(request, 1000), null);
  assert.equal(checkLocalRequest(request, 1001).status, 429);
  assert.equal(checkLocalRequest(request, 62000), null);
});

const html = fs.readFileSync(path.join(root, '..', 'mesa_de_ayuda_v0_46_necesita_mi_atencion.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]).filter(text => text.trim());
const script = scripts.join('\n');
const ast = ts.createSourceFile('legacy.js', script, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
function legacyFunction(name) { const node = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name); assert.ok(node, name); return node.getText(ast); }
test('todos los scripts HTML tienen sintaxis JavaScript válida', () => scripts.forEach(code => assert.doesNotThrow(() => new vm.Script(code))));
test('100 aperturas de pestañas HTML no acumulan listeners', () => {
  let renders = 0; const listeners = []; const button = { dataset: { ticketFullTab: 'history' }, addEventListener: (event, handler) => listeners.push(handler) };
  const sandbox = { document: { querySelectorAll: selector => selector.startsWith('#ticketFullTabs') ? [button] : [], getElementById: () => null }, renderTicketFullDetail: () => renders++ };
  vm.createContext(sandbox); vm.runInContext(legacyFunction('bindTicketFullDetail'), sandbox);
  for (let i = 0; i < 100; i++) sandbox.bindTicketFullDetail({});
  button.onclick?.(); listeners.forEach(handler => handler()); assert.equal(renders, 1);
});
test('reapertura del detalle HTML llega al flujo de aprobación', () => {
  let action; const sandbox = { detailTicket: {}, session: { role: 'Supervisor' }, canEditTicket: () => true, handleTicketSolutionReview: (_, value) => action = value };
  vm.createContext(sandbox); vm.runInContext(legacyFunction('applyTicketFullAction'), sandbox); sandbox.applyTicketFullAction('reopen'); assert.equal(action, 'reopen');
});
test('HTML escapa XSS y fórmulas de reportes', () => {
  const sandbox = {}; vm.createContext(sandbox);
  vm.runInContext(legacyFunction('escapeHtml') + '\n' + legacyFunction('supportAssistantCsvCell'), sandbox);
  assert.equal(sandbox.escapeHtml('<img src=x onerror="bad()">'), '&lt;img src=x onerror=&quot;bad()&quot;&gt;');
  assert.equal(sandbox.supportAssistantCsvCell('=1+1'), '"\'=1+1"');
});
test('almacenamiento corrupto no sobrescribe el respaldo local', () => {
  const store = new Map([['broken', '{bad json']]); let warning = 0;
  global.localStorage = { getItem: key => store.get(key) || null, setItem: (key, value) => store.set(key, value) };
  global.window = { dispatchEvent: () => warning++ }; global.CustomEvent = class { constructor(type) { this.type = type; } };
  const storage = loadTS('src/lib/storage.ts');
  assert.deepEqual(storage.readStoredValue('broken', []), []); storage.persistValue('broken', []);
  assert.equal(store.get('broken'), '{bad json'); assert.equal(warning, 1);
  delete global.localStorage; delete global.window;
});

test('URLs de adjuntos rechazan JavaScript y HTML ejecutable', () => {
  const { attachmentUrl } = loadTS('src/lib/attachmentUrl.ts');
  assert.equal(attachmentUrl('javascript:alert(1)'), undefined);
  assert.equal(attachmentUrl('data:text/html,<script>bad()</script>'), undefined);
  assert.equal(attachmentUrl('https://example.invalid/document.pdf'), 'https://example.invalid/document.pdf');
});
test('HTML no acepta controles manipulados para cambiar prioridad/asignación de técnico', () => {
  const ticket = { id: 'TK-42', status: 'En atención', priority: 'Media', tech: 'Ana', solution: '' };
  const values = { ticketFullStatus: 'Resuelto', ticketFullPriority: 'Crítica', ticketFullTechnician: 'Otra persona', ticketFullSolution: '', ticketFullDiagnosis: 'Trabajo registrado' };
  const sandbox = { detailTicket: ticket, session: { role: 'Técnico' }, document: { getElementById: id => ({ value: values[id] }) }, canEditTicket: () => true, canReassignTicket: () => false, requiresApprovalLock: () => false, recordTicketWorkflowEvent: () => {}, refreshTicketWorkflowViews: () => {} };
  vm.createContext(sandbox); vm.runInContext(legacyFunction('saveTicketFullDetail'), sandbox); sandbox.saveTicketFullDetail();
  assert.equal(ticket.priority, 'Media'); assert.equal(ticket.tech, 'Ana'); assert.equal(ticket.status, 'En atención'); assert.equal(ticket.diagnosis, 'Trabajo registrado');
});
test('API valida JSON, tamaño, consulta y respuesta local sin credenciales', async () => {
  const originalKey = process.env.GEMINI_API_KEY; const originalModel = process.env.GEMINI_MODEL;
  delete process.env.GEMINI_API_KEY; delete process.env.GEMINI_MODEL;
  try {
    const { handleApiRequest } = loadTS('server/apiMiddleware.ts');
    const request = async (body, endpoint = '/api/ai/assistant') => {
      const req = new EventEmitter(); Object.assign(req, { url: endpoint, method: 'POST', socket: { remoteAddress: '::ffff:127.0.0.1' }, headers: { host: 'localhost:3000', 'content-type': 'application/json' } });
      const response = { statusCode: 200, headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(value) { this.body = JSON.parse(value); } };
      const pending = handleApiRequest(req, response, () => {});
      req.emit('data', Buffer.from(body)); req.emit('end'); await pending; return response;
    };
    assert.equal((await request('{broken')).statusCode, 400);
    assert.equal((await request('null')).statusCode, 400);
    assert.equal((await request(JSON.stringify({ message: '' }))).statusCode, 400);
    assert.equal((await request(' '.repeat(1024 * 1024 + 1))).statusCode, 413);
    const success = await request(JSON.stringify({ message: 'Resumen', context: {} }));
    assert.equal(success.statusCode, 200); assert.equal(success.body.source, 'offline-rule-engine');
    assert.equal(success.headers['Cache-Control'], 'no-store');
  } finally {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.GEMINI_MODEL; else process.env.GEMINI_MODEL = originalModel;
  }
});

test('API entrega el directorio privado solo por el endpoint local', needsRegistry, async () => {
  const { configureApiRoot, handleApiRequest } = loadTS('server/apiMiddleware.ts');
  configureApiRoot(root);
  const req = new EventEmitter();
  Object.assign(req, { url: '/api/registry', method: 'GET', socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'localhost:3000' } });
  const response = { statusCode: 200, headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(value) { this.body = JSON.parse(value); } };
  await handleApiRequest(req, response, () => {});
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.stats.employees, 3540);
  assert.equal(response.body.stats.assets, 1173);
  assert.equal(response.headers['Cache-Control'], 'no-store');
});

test('centro operativo de salidas conserva mapa, módulos y puente seguro con la aplicación', needsOperations, () => {
  const operationalHtml = fs.readFileSync(path.join(root, '.local-data', 'salidas-tecnicas-operativo.html'), 'utf8');
  const requiredFeatures = [
    'id="technicalMap"',
    'Centro operativo',
    'Bandeja inteligente de correos',
    'Centro de asignación',
    'Alertas administrativas',
    'Calidad de datos',
    'salidas-tecnicas-operativo',
    "location.origin",
  ];
  for (const feature of requiredFeatures) assert.ok(operationalHtml.includes(feature), feature);
  assert.equal((operationalHtml.match(/"id":"mymaps-/g) || []).length, 151);
  assert.ok(operationalHtml.includes("helpdesk:ticket-prefill") || operationalHtml.includes("open-new-ticket"));
});

test('mapa completo se amplía dentro del sistema y no abre otra pestaña', () => {
  const view = fs.readFileSync(path.join(root, 'src', 'components', 'visits', 'ExternalVisitsView.tsx'), 'utf8');
  assert.ok(view.includes('Ampliar dentro del módulo'));
  assert.ok(view.includes('setIsExpanded'));
  assert.ok(view.includes('fixed inset-0'));
  assert.ok(view.includes("document.body.style.overflow = 'hidden'"));
  assert.equal(view.includes('target="_blank"'), false);
  assert.equal(view.includes('fixed inset-2'), false);
  assert.ok(view.includes("type: 'sync-ui-state'"));
  assert.ok(view.includes("document.body.classList.contains('helpdesk-light')"));
  const importer = fs.readFileSync(path.join(root, 'scripts', 'import-technical-operations.mjs'), 'utf8');
  assert.ok(importer.includes('mesa-ayuda-expanded .map-frame'));
  assert.ok(importer.includes("classList.toggle('mesa-ayuda-dark'"));
  assert.ok(importer.includes('mesa-ayuda-dark .leaflet-container'));
  assert.ok(importer.includes("classList.toggle('mesa-ayuda-embedded', !expanded)"));
  assert.ok(importer.includes("classList.toggle('compact-mode', !expanded)"));
  assert.ok(importer.includes('body.mesa-ayuda-expanded .sidebar'));
  assert.ok(importer.includes('body.mesa-ayuda-expanded .mobile-menu'));
  assert.ok(importer.includes("classList.add('nav-collapsed')"));
});

test('HTML independiente conserva la ampliación sin menú lateral duplicado', () => {
  assert.ok(html.includes('id="technicalVisitExpand"'));
  assert.ok(html.includes('id="technicalVisitExpandReturn"'));
  assert.ok(html.includes('id="technicalOperationsFrame"'));
  assert.ok(html.includes('app/.local-data/salidas-tecnicas-operativo.html?embed=1'));
  assert.ok(html.includes('id="technicalOperationsTab"'));
  assert.ok(html.includes('id="technicalLinkedTab"'));
  assert.ok(html.includes('function technicalOperationsSnapshot()'));
  assert.ok(html.includes('type,"sync-operation-data"') || html.includes('"sync-operation-data",technicalOperationsSnapshot()'));
  assert.ok(html.includes('function setTechnicalVisitExpanded(expanded)'));
  assert.ok(html.includes('body.technical-visits-expanded .sidebar'));
  assert.ok(html.includes('body.technical-visits-expanded #technicalOperationsShell'));
  assert.ok(html.includes('Volver a la vista normal'));
  assert.ok(html.includes('event.key==="Escape"&&technicalVisitExpanded'));
});

test('salidas técnicas sincroniza tickets, visitas y técnicos reales con el mapa', () => {
  const view = fs.readFileSync(path.join(root, 'src', 'components', 'visits', 'ExternalVisitsView.tsx'), 'utf8');
  const importer = fs.readFileSync(path.join(root, 'scripts', 'import-technical-operations.mjs'), 'utf8');

  assert.match(view, /type: 'sync-operation-data'/);
  assert.match(view, /ticket\.requiresExternalVisit/);
  assert.match(view, /ticket\.status === 'Seguimiento'/);
  assert.match(view, /technicians\.map/);
  assert.match(view, /emailProposals: emails/);
  assert.match(importer, /applyOperationalSnapshot/);
  assert.match(importer, /window\.__mesaAyudaOperationalData/);
  assert.match(importer, /site\.tickets\.push\(ticket\)/);
  assert.match(importer, /Abrir ticket oficial/);
});

test('API mantiene el centro operativo y sus datos administrativos fuera de public', needsOperations, async () => {
  const { configureApiRoot, handleApiRequest } = loadTS('server/apiMiddleware.ts');
  configureApiRoot(root);
  assert.equal(fs.existsSync(path.join(root, 'public', 'salidas-tecnicas-operativo.html')), false);
  const req = new EventEmitter();
  Object.assign(req, { url: '/api/technical-operations?embed=1', method: 'GET', socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'localhost:3000' } });
  const response = { statusCode: 200, headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(value) { this.body = value; } };
  await handleApiRequest(req, response, () => {});
  assert.equal(response.statusCode, 200);
  assert.match(response.headers['Content-Type'], /^text\/html/);
  assert.equal(response.headers['Cache-Control'], 'no-store');
  assert.ok(response.headers['Content-Security-Policy'].includes("frame-ancestors 'self'"));
  assert.ok(response.body.includes('id="technicalMap"'));
});

test('API entrega el catálogo geográfico privado completo solo en local', needsSites, async () => {
  const { configureApiRoot, handleApiRequest } = loadTS('server/apiMiddleware.ts');
  configureApiRoot(root);
  const req = new EventEmitter();
  Object.assign(req, { url: '/api/technical-sites', method: 'GET', socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'localhost:3000' } });
  const response = { statusCode: 200, headers: {}, setHeader(key, value) { this.headers[key] = value; }, end(value) { this.body = JSON.parse(value); } };
  await handleApiRequest(req, response, () => {});
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.stats.sites, 156);
  assert.equal(response.body.stats.withCoordinates, 156);
  assert.equal(response.headers['Cache-Control'], 'no-store');
});

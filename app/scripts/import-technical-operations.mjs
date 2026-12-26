import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';

const sourcePath = process.argv[2];

if (!sourcePath) {
  console.error('Uso: npm run import:technical-operations -- "ruta\\salidas-tecnicas.html"');
  process.exit(1);
}

const targetPath = resolve('.local-data', 'salidas-tecnicas-operativo.html');
const source = await readFile(resolve(sourcePath), 'utf8');

if (!source.includes('<title>Salidas Técnicas · Mesa de Ayuda</title>') || !source.includes('id="technicalMap"')) {
  throw new Error('El archivo no corresponde al sistema de Salidas Técnicas esperado.');
}

const integrationStyles = `
  <style id="mesa-ayuda-integration">
    body.mesa-ayuda-embedded { overflow: auto !important; background: #f3f6f9 !important; }
    body.mesa-ayuda-embedded .app { display: block !important; min-height: 100vh !important; }
    body.mesa-ayuda-embedded .sidebar,
    body.mesa-ayuda-embedded .topbar { display: none !important; }
    body.mesa-ayuda-embedded main { width: auto !important; min-height: 100vh !important; height: auto !important; overflow: visible !important; }
    body.mesa-ayuda-embedded .workspace { width: auto !important; height: auto !important; max-width: 1620px !important; margin: 0 auto !important; padding: 20px !important; }
    body.mesa-ayuda-embedded .operations-hub { scroll-margin-top: 18px; }
    body.mesa-ayuda-embedded.mesa-ayuda-expanded { overflow: hidden !important; }
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .workspace { height: 100vh !important; max-width: none !important; padding: 0 !important; }
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .overview,
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .stats,
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .filters,
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .email-strip,
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .operations-hub { display: none !important; }
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .map-layout { display: grid !important; grid-template-columns: minmax(0, 1fr) minmax(330px, 380px) !important; gap: 0 !important; height: 100vh !important; }
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .map-card,
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .map-frame,
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .detail { height: 100vh !important; min-height: 100vh !important; max-height: none !important; border-radius: 0 !important; }
    body.mesa-ayuda-embedded.mesa-ayuda-expanded .detail { border-width: 0 0 0 1px !important; }
    body.mesa-ayuda-expanded .sidebar,
    body.mesa-ayuda-expanded .mobile-menu { display: none !important; }
    body.mesa-ayuda-expanded .topbar,
    body.mesa-ayuda-expanded .map-toolbar { left: 16px !important; }

    body.mesa-ayuda-dark {
      color-scheme: dark;
      --ink: #e2e8f0;
      --muted: #94a3b8;
      --line: #334155;
      --panel: rgba(15,23,42,.97);
      --blue-soft: rgba(37,99,235,.18);
      background: #020617 !important;
      color: #e2e8f0 !important;
    }
    body.mesa-ayuda-dark main,
    body.mesa-ayuda-dark .workspace { background: #020617 !important; }
    body.mesa-ayuda-dark .stat,
    body.mesa-ayuda-dark .assignment-filter,
    body.mesa-ayuda-dark .map-card,
    body.mesa-ayuda-dark .detail,
    body.mesa-ayuda-dark .detail-head,
    body.mesa-ayuda-dark .section,
    body.mesa-ayuda-dark .email-strip,
    body.mesa-ayuda-dark .operations-hub,
    body.mesa-ayuda-dark .ops-card,
    body.mesa-ayuda-dark .proposal,
    body.mesa-ayuda-dark .alert-item,
    body.mesa-ayuda-dark .quality-item,
    body.mesa-ayuda-dark dialog,
    body.mesa-ayuda-dark .dialog-head { background: #0f172a !important; border-color: #334155 !important; color: #e2e8f0 !important; }
    body.mesa-ayuda-dark .filters,
    body.mesa-ayuda-dark .map-toolbar,
    body.mesa-ayuda-dark .legend { background: rgba(15,23,42,.94) !important; border-color: #334155 !important; color: #cbd5e1 !important; }
    body.mesa-ayuda-dark input,
    body.mesa-ayuda-dark select,
    body.mesa-ayuda-dark textarea,
    body.mesa-ayuda-dark .secondary,
    body.mesa-ayuda-dark .map-tab,
    body.mesa-ayuda-dark .assignment-option { background: #111827 !important; border-color: #334155 !important; color: #e2e8f0 !important; }
    body.mesa-ayuda-dark .map-tab.active,
    body.mesa-ayuda-dark .assignment-option.active { background: #2563eb !important; color: #fff !important; }
    body.mesa-ayuda-dark h1,
    body.mesa-ayuda-dark h2,
    body.mesa-ayuda-dark h3,
    body.mesa-ayuda-dark h4,
    body.mesa-ayuda-dark strong,
    body.mesa-ayuda-dark .ticket-link { color: #f8fafc !important; }
    body.mesa-ayuda-dark small,
    body.mesa-ayuda-dark p,
    body.mesa-ayuda-dark .address,
    body.mesa-ayuda-dark .proposal-meta,
    body.mesa-ayuda-dark .info-grid small { color: #94a3b8 !important; }
    body.mesa-ayuda-dark table th { background: #111827 !important; color: #cbd5e1 !important; }
    body.mesa-ayuda-dark table td { border-color: #334155 !important; color: #e2e8f0 !important; }
    body.mesa-ayuda-dark .board-column,
    body.mesa-ayuda-dark .board-ticket,
    body.mesa-ayuda-dark .ticket-card,
    body.mesa-ayuda-dark .info-grid > div { background: #111827 !important; border-color: #334155 !important; color: #e2e8f0 !important; }
    body.mesa-ayuda-dark .map-frame,
    body.mesa-ayuda-dark .leaflet-container { background: #0b1220 !important; }
    body.mesa-ayuda-dark .leaflet-tile-pane { filter: brightness(.62) saturate(.65) contrast(1.18); }
    body.mesa-ayuda-dark .leaflet-control-zoom a { background: #0f172a !important; color: #e2e8f0 !important; border-color: #334155 !important; }
    @media (max-width: 720px) {
      body.mesa-ayuda-embedded .workspace { padding: 12px !important; }
      body.mesa-ayuda-embedded.mesa-ayuda-expanded .workspace { padding: 0 !important; }
      body.mesa-ayuda-embedded.mesa-ayuda-expanded .map-layout { grid-template-columns: 1fr !important; }
      body.mesa-ayuda-embedded.mesa-ayuda-expanded .detail { display: none !important; }
    }
  </style>`;

const integrationBridge = `
  <script id="mesa-ayuda-bridge">
    (() => {
      const params = new URLSearchParams(location.search);
      const embedded = params.get('embed') === '1';
      if (embedded) {
        document.body.classList.add('compact-mode', 'nav-collapsed', 'mesa-ayuda-embedded');
        localStorage.setItem('salidasViewMode', 'panel');
        const assignButton = document.getElementById('assignTicket');
        if (assignButton) assignButton.textContent = 'Abrir ticket oficial';
      }
      const bridgeOrigin = location.origin && location.origin !== 'null' ? location.origin : '*';
      const notifyParent = (type, detail = {}) => {
        if (window.parent !== window) window.parent.postMessage({ source: 'salidas-tecnicas-operativo', type, ...detail }, bridgeOrigin);
      };
      const normalizeBridgeText = (value) => String(value || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const findSnapshotSite = (ticket) => {
        const locationId = String(ticket.locationId || '');
        const locationName = normalizeBridgeText(ticket.locationName);
        return sites.find((site) => site.id === locationId)
          || sites.find((site) => {
            const names = [site.name, ...(site.aliases || [])].map(normalizeBridgeText);
            return names.includes(locationName)
              || names.some((name) => name.length > 5 && (name.includes(locationName) || locationName.includes(name)));
          });
      };
      const applyOperationalSnapshot = (payload) => {
        if (!payload || !Array.isArray(payload.tickets) || !Array.isArray(payload.technicians)) return;
        const tickets = payload.tickets.slice(0, 500).map((ticket) => ({ ...ticket }));
        sites.forEach((site) => {
          site.pending = 0;
          site.resource = 0;
          site.resolved = 0;
          site.status = 'idle';
          site.tickets = [];
        });
        const rank = { urgent: 6, onsite: 5, scheduled: 4, resource: 3, pending: 2, resolved: 1, idle: 0 };
        tickets.forEach((ticket) => {
          const site = findSnapshotSite(ticket);
          if (!site) return;
          ticket.locationId = site.id;
          ticket.locationName = site.name;
          const peopleIds = peopleFromSites().filter((person) => person.locationId === site.id).map((person) => person.id);
          ticket.peopleIds = peopleIds;
          site.tickets.push(ticket);
          if (ticket.status === 'resolved') site.resolved += 1;
          else if (ticket.status === 'resource') site.resource += 1;
          else site.pending += 1;
          if ((rank[ticket.status] || 0) > (rank[site.status] || 0)) site.status = ticket.status;
          if (ticket.technician && ticket.technician !== 'Sin asignar') site.technician = ticket.technician;
          if (ticket.scheduledAt) site.visit = ticket.scheduledAt;
          if (ticket.title) site.issue = ticket.title;
          if (ticket.id) site.report = ticket.id;
          if (ticket.asset) site.asset = ticket.asset;
        });
        emailProposals = (Array.isArray(payload.emailProposals) ? payload.emailProposals : []).map((proposal) => {
          const site = findSnapshotSite(proposal);
          return site ? { ...proposal, locationId:site.id, assignmentType:'operational' } : null;
        }).filter(Boolean);
        window.__mesaAyudaOperationalData = { ...payload, tickets };
        renderMarkers();
        renderOperationsHub();
        if (selected) renderDetail();
      };
      document.addEventListener('click', (event) => {
        if (!embedded) return;
        const stopLocalAction = () => {
          event.preventDefault();
          event.stopImmediatePropagation();
        };
        const action = event.target.closest('[data-action]')?.dataset.action;
        if (action === 'new') {
          stopLocalAction();
          notifyParent('open-new-ticket', {
            prefill: selected ? {
              locationId: selected.id,
              locationName: selected.name,
              address: selected.address,
              department: selected.department,
              subject: 'Soporte técnico en ' + selected.name,
              initialRequirement: selected.issue || 'Describe el requerimiento técnico detectado en la sede.',
              category: [selected.issue, selected.asset].filter(Boolean).join(' ') || 'Hardware',
              requiresExternalVisit: true,
            } : undefined,
          });
          return;
        }
        const ticketId = event.target.closest('[data-ticket-id]')?.dataset.ticketId;
        if (ticketId) {
          const ticket = ticketsFromSites().find(item => item.id === ticketId);
          stopLocalAction();
          notifyParent('open-ticket', { ticketId, locationName: ticket?.locationName, subject: ticket?.title });
          return;
        }
        const proposalButton = event.target.closest('[data-proposal-action="approve"]');
        if (proposalButton) {
          const proposal = emailProposals.find(item => item.id === proposalButton.dataset.proposalId);
          const site = proposal && sites.find(item => item.id === proposal.locationId);
          if (!proposal || !site) return;
          stopLocalAction();
          notifyParent('open-new-ticket', {
            prefill: {
              locationId: site.id,
              locationName: site.name,
              address: site.address,
              department: site.department,
              subject: proposal.subject,
              initialRequirement: proposal.excerpt,
              category: proposal.category,
              priority: proposal.priority === 'urgent' ? 'Crítica' : proposal.priority === 'pending' ? 'Alta' : 'Media',
              requiresExternalVisit: true,
            },
          });
          return;
        }
        if (event.target.closest('#assignTicket')) {
          const ticketId = document.getElementById('assignmentTicket')?.value;
          if (!ticketId) return;
          const ticket = ticketsFromSites().find(item => item.id === ticketId);
          stopLocalAction();
          notifyParent('open-ticket', { ticketId, locationName: ticket?.locationName, subject: ticket?.title });
        }
      }, true);
      window.addEventListener('message', (event) => {
        if ((window.location.origin !== 'null' && event.origin !== window.location.origin) || event.data?.source !== 'mesa-ayuda-ti') return;
        if (event.data.type === 'refresh') location.reload();
        if (event.data.type === 'sync-operation-data') applyOperationalSnapshot(event.data.payload);
        if (event.data.type === 'sync-ui-state') {
          const nextTheme = event.data.payload?.theme === 'light' ? 'light' : 'dark';
          const expanded = Boolean(event.data.payload?.expanded);
          document.body.classList.toggle('mesa-ayuda-dark', nextTheme === 'dark');
          document.body.classList.toggle('mesa-ayuda-expanded', expanded);
          document.body.classList.toggle('mesa-ayuda-embedded', !expanded);
          document.body.classList.toggle('compact-mode', !expanded);
          // El módulo ya vive dentro de la navegación principal de Mesa de Ayuda.
          // La vista ampliada conserva el mapa completo, pero evita un segundo menú lateral.
          document.body.classList.add('nav-collapsed');
          if (typeof updateSidebarToggle === 'function') updateSidebarToggle();
          if (typeof updateViewModeToggle === 'function') updateViewModeToggle();
          requestAnimationFrame(() => technicalMap.invalidateSize());
          window.setTimeout(() => technicalMap.invalidateSize(), 260);
        }
      });
      window.addEventListener('load', () => notifyParent('ready'));
    })();
  </script>`;

const output = source
  .replace(
    'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  )
  .replace("      subdomains: 'abcd',\n", '')
  .replace(
    ' contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
    ' contributors',
  )
  .replace(
    /    function ticketsFromSites\(\) \{\n      const people = peopleFromSites\(\);/,
    `    function ticketsFromSites() {
      const liveTickets = window.__mesaAyudaOperationalData?.tickets;
      if (Array.isArray(liveTickets)) return liveTickets.map(ticket => ({ ...ticket, peopleIds:Array.isArray(ticket.peopleIds) ? ticket.peopleIds : [] }));
      const people = peopleFromSites();`,
  )
  .replace(
    "    function ticketSite(ticket) { return sites.find(site => site.id === ticket.locationId); }",
    "    function ticketSite(ticket) { return sites.find(site => site.id === ticket.locationId) || { id:ticket.locationId, name:ticket.locationName || 'Sede sin ubicar', address:ticket.address || 'Dirección no registrada', scope:'external', status:ticket.status || 'pending', asset:ticket.asset || 'Sin equipo asociado', contact:'No registrado' }; }",
  )
  .replace(
    "        return { ...ticket, site, priority: ticketPriority(site), category: ticket.category || ticketCategory(site), due: ticket.status === 'urgent' ? 'Hoy · 2 horas' : ticket.status === 'scheduled' ? 'Visita programada' : '48 horas' };",
    "        return { ...ticket, site, priority: ticket.priority || ticketPriority(site), category: ticket.category || ticketCategory(site), due: ticket.due || (ticket.status === 'urgent' ? 'Hoy · 2 horas' : ticket.status === 'scheduled' ? 'Visita programada' : '48 horas') };",
  )
  .replace(
    "      const technicians = ['David Singh','María Gómez','Luis Batista'].map(name => ({name,load:tickets.filter(ticket => ticket.technician === name).length})).sort((a,b) => a.load - b.load);",
    "      const liveTechnicians = window.__mesaAyudaOperationalData?.technicians;\n      const technicians = (Array.isArray(liveTechnicians) && liveTechnicians.length ? liveTechnicians.map(item => ({name:item.name,load:Number(item.load || 0)})) : ['David Singh','María Gómez','Luis Batista'].map(name => ({name,load:tickets.filter(ticket => ticket.technician === name).length}))).sort((a,b) => a.load - b.load);",
  )
  .replace('</head>', `${integrationStyles}\n</head>`)
  .replace('</body>', `${integrationBridge}\n</body>`);

await mkdir(dirname(targetPath), { recursive: true });
await writeFile(targetPath, output, 'utf8');

const importedSites = (output.match(/"id":"mymaps-/g) || []).length;
console.log(`Sistema importado en ${targetPath}`);
console.log(`${importedSites} ubicaciones cartográficas importadas, además de las sedes operativas base.`);

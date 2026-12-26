import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readPreference, writePreference } from '../../lib/storage';
import {
  AlertOctagon,
  BarChart3,
  Bell,
  BrainCircuit,
  BookOpen,
  BriefcaseBusiness,
  CheckSquare2,
  ChevronRight,
  FileBarChart,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Monitor,
  Moon,
  Network,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Ticket as TicketIcon,
  Truck,
  UserRound,
  Workflow,
  X,
} from 'lucide-react';
import { ActiveTab, useHelpDesk } from '../../context/HelpDeskContext';
import { useOperations } from '../../context/OperationsContext';
import { UserRole } from '../../types';

type MenuItem = {
  id: ActiveTab;
  label: string;
  searchAliases?: string;
  icon: React.ReactNode;
  roles: UserRole[];
};

type MenuGroup = {
  id: string;
  label: string;
  icon: React.ReactNode;
  itemIds: ActiveTab[];
};

const SIDEBAR_COLLAPSED_KEY = 'mesaSidebarCollapsed';
const SIDEBAR_OPEN_GROUP_KEY = 'mesaSidebarOpenGroup';
const THEME_KEY = 'mesaTheme';

const normalize = (value: string) => value
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    setIsNewTicketOpen,
    currentUser,
  } = useHelpDesk();
  const { problems, majorIncidents } = useOperations();
  const [collapsed, setCollapsed] = useState(() => readPreference(SIDEBAR_COLLAPSED_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [openGroup, setOpenGroup] = useState('');
  const [previewGroup, setPreviewGroup] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readPreference(THEME_KEY) === 'light' ? 'light' : 'dark');
  const searchRef = useRef<HTMLInputElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const allStaffRoles: UserRole[] = ['Administrador', 'Supervisor', 'Técnico', 'Mesa de Ayuda'];
  const supervisorRoles: UserRole[] = ['Administrador', 'Supervisor'];

  const items = useMemo<MenuItem[]>(() => [
    { id: 'attention', label: 'Atención', searchAliases: 'Necesita mi atención pendientes', icon: <Bell />, roles: allStaffRoles },
    { id: 'tickets', label: 'Tickets', searchAliases: 'Mi grupo bandeja', icon: <TicketIcon />, roles: allStaffRoles },
    { id: 'personal', label: 'Mi vista', searchAliases: 'Perfil personal', icon: <UserRound />, roles: allStaffRoles },
    { id: 'email', label: 'Correo', searchAliases: 'M365 Graph buzón', icon: <Mail />, roles: allStaffRoles },
    { id: 'ai-engine', label: 'Motor de IA', searchAliases: 'Copiloto clasificación duplicados asignación', icon: <BrainCircuit />, roles: allStaffRoles },
    { id: 'visits', label: 'Salidas técnicas', searchAliases: 'Visitas sedes', icon: <Truck />, roles: allStaffRoles },
    { id: 'approvals', label: 'Aprobaciones', icon: <CheckSquare2 />, roles: supervisorRoles },
    { id: 'followup', label: 'Seguimiento', icon: <RotateCcw />, roles: ['Administrador'] },
    { id: 'problems', label: 'Problemas', searchAliases: 'Causa raíz', icon: <AlertOctagon />, roles: allStaffRoles },
    { id: 'incidents', label: 'Incidentes masivos', icon: <Network />, roles: allStaffRoles },
    { id: 'catalog', label: 'Catálogo de servicios', icon: <LibraryBig />, roles: allStaffRoles },
    { id: 'registry', label: 'Directorio y activos', searchAliases: 'Colaboradores empleados cédulas inventario equipos', icon: <Monitor />, roles: allStaffRoles },
    { id: 'locations', label: 'Sedes y mapa', searchAliases: 'Ubicaciones activos', icon: <MapPin />, roles: allStaffRoles },
    { id: 'knowledge', label: 'Base de conocimiento', searchAliases: 'Servicios guías', icon: <BookOpen />, roles: allStaffRoles },
    { id: 'analytics', label: 'Analítica', searchAliases: 'Gráficas indicadores', icon: <BarChart3 />, roles: allStaffRoles },
    { id: 'reports', label: 'Reportes', icon: <FileBarChart />, roles: allStaffRoles },
    { id: 'rules', label: 'Reglas automáticas', icon: <Workflow />, roles: ['Administrador'] },
    { id: 'audit', label: 'Auditoría y logs', icon: <ShieldCheck />, roles: supervisorRoles },
    { id: 'admin', label: 'Administración', searchAliases: 'Panel admin RBAC', icon: <Settings />, roles: ['Administrador'] },
  ], [currentUser.role]);

  const groups = useMemo<MenuGroup[]>(() => [
    { id: 'operation', label: 'Operación', icon: <BriefcaseBusiness />, itemIds: ['attention', 'tickets', 'personal', 'email', 'ai-engine', 'visits', 'approvals', 'followup'] },
    { id: 'service', label: 'Gestión del servicio', icon: <LibraryBig />, itemIds: ['problems', 'incidents', 'catalog', 'registry', 'locations', 'knowledge'] },
    { id: 'analytics', label: 'Analítica y reportes', icon: <BarChart3 />, itemIds: ['analytics', 'reports'] },
    { id: 'administration', label: 'Administración', icon: <ShieldCheck />, itemIds: ['rules', 'audit', 'admin'] },
  ], []);

  const allowedItems = useMemo(
    () => items.filter((item) => item.roles.includes(currentUser.role)),
    [currentUser.role, items],
  );

  const visibleGroups = useMemo(() => {
    const query = normalize(navSearch);
    return groups.map((group) => {
      const groupMatch = query && normalize(group.label).includes(query);
      const groupItems = allowedItems.filter((item) => group.itemIds.includes(item.id));
      const visibleItems = query
        ? groupItems.filter((item) => groupMatch || normalize(`${item.label} ${item.searchAliases || ''} ${group.label}`).includes(query))
        : groupItems;
      return { ...group, items: visibleItems };
    }).filter((group) => group.items.length > 0);
  }, [allowedItems, groups, navSearch]);

  const activeGroup = groups.find((group) => group.itemIds.includes(activeTab))?.id || '';
  const noResults = !!navSearch.trim() && visibleGroups.length === 0;

  useEffect(() => {
    const key = `${SIDEBAR_OPEN_GROUP_KEY}:${currentUser.role}`;
    const preferred = readPreference(key) || '';
    const available = groups.find((group) => group.itemIds.some((id) => allowedItems.some((item) => item.id === id)))?.id || '';
    setOpenGroup(activeGroup || (groups.some((group) => group.id === preferred) ? preferred : available));
  }, [currentUser.role]);

  useEffect(() => {
    if (activeGroup) setOpenGroup(activeGroup);
  }, [activeGroup]);

  useEffect(() => {
    document.body.classList.toggle('helpdesk-light', theme === 'light');
    document.body.classList.add('helpdesk-theme-transitioning');
    writePreference(THEME_KEY, theme);
    const timer = window.setTimeout(() => document.body.classList.remove('helpdesk-theme-transitioning'), 280);
    return () => window.clearTimeout(timer);
  }, [theme]);

  useEffect(() => {
    const toggleMobile = () => setMobileOpen((value) => !value);
    const closeMobile = () => setMobileOpen(false);
    window.addEventListener('helpdesk:toggle-mobile-menu', toggleMobile);
    window.addEventListener('helpdesk:close-mobile-menu', closeMobile);
    window.addEventListener('resize', closeMobile);
    return () => {
      window.removeEventListener('helpdesk:toggle-mobile-menu', toggleMobile);
      window.removeEventListener('helpdesk:close-mobile-menu', closeMobile);
      window.removeEventListener('resize', closeMobile);
    };
  }, []);

  useEffect(() => {
    const focusMenuSearch = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (event.key === '/' && !editing) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    document.addEventListener('keydown', focusMenuSearch);
    return () => document.removeEventListener('keydown', focusMenuSearch);
  }, []);

  useEffect(() => () => {
    if (previewTimer.current) window.clearTimeout(previewTimer.current);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  }, []);

  const setGroupOpen = (groupId: string) => {
    const next = openGroup === groupId ? '' : groupId;
    setOpenGroup(next);
    setPreviewGroup('');
    const key = `${SIDEBAR_OPEN_GROUP_KEY}:${currentUser.role}`;
    if (next) writePreference(key, next);
    else writePreference(key, null);
  };

  const handleGroupEnter = (groupId: string) => {
    if (openGroup === groupId) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (previewTimer.current) window.clearTimeout(previewTimer.current);
    previewTimer.current = window.setTimeout(() => setPreviewGroup(groupId), 220);
  };

  const handleGroupLeave = (groupId: string) => {
    if (previewTimer.current) window.clearTimeout(previewTimer.current);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setPreviewGroup((value) => value === groupId ? '' : value);
    }, 320);
  };

  const closeAfterNavigation = () => {
    setNavSearch('');
    setPreviewGroup('');
    setMobileOpen(false);
  };

  const navigate = (id: ActiveTab) => {
    setActiveTab(id);
    closeAfterNavigation();
  };

  const handleQuickAction = () => {
    if (currentUser.role === 'Usuario') {
      setActiveTab('portal');
      closeAfterNavigation();
      window.setTimeout(() => document.getElementById('portal-create-request')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
      return;
    }
    setIsNewTicketOpen(true);
    closeAfterNavigation();
  };

  const toggleCollapsed = () => {
    if (window.innerWidth <= 850) {
      setMobileOpen(false);
      return;
    }
    const next = !collapsed;
    setCollapsed(next);
    setPreviewGroup('');
    writePreference(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setNavSearch('');
      searchRef.current?.focus();
      return;
    }
    if (event.key === 'Enter' || event.key === 'ArrowDown') {
      const first = sidebarRef.current?.querySelector<HTMLButtonElement>('[data-sidebar-view="true"]');
      if (!first) return;
      event.preventDefault();
      if (event.key === 'Enter') first.click();
      else first.focus();
    }
  };

  const profileMeta = currentUser.technicalGroup || currentUser.department || 'Mesa de Ayuda';
  const authMeta = currentUser.authSource === 'Local' || currentUser.role === 'Administrador'
    ? 'Acceso local seguro'
    : `AD: ${currentUser.adUsername || currentUser.email.split('@')[0]}`;

  return (
    <>
      <button
        type="button"
        aria-label="Cerrar menú"
        className={`mesa-sidebar-backdrop ${mobileOpen ? 'is-visible' : ''}`}
        onClick={() => setMobileOpen(false)}
      />
      <aside
        ref={sidebarRef}
        id="mesa-sidebar"
        className={`mesa-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}
      >
        <div className="mesa-sidebar-top">
          <button
            type="button"
            className="mesa-sidebar-toggle"
            onClick={toggleCollapsed}
            aria-label={mobileOpen ? 'Cerrar menú' : collapsed ? 'Expandir menú' : 'Contraer menú'}
            aria-expanded={mobileOpen || !collapsed}
          >
            {mobileOpen ? <X /> : collapsed ? <PanelLeftOpen /> : <Menu />}
          </button>

          <div className="mesa-sidebar-brand">
            <span className="mesa-sidebar-logo" aria-hidden="true">
              <img src="/assets/logo-mesa-de-ayuda-ti.png" alt="" />
            </span>
            <span className="mesa-sidebar-brand-copy">
              <b>Mesa de Ayuda TI</b>
              <small>DTI · Municipio de Panamá</small>
            </span>
          </div>

          <div className="mesa-sidebar-search">
            <div className="mesa-sidebar-search-shell">
              <Search className="mesa-sidebar-search-icon" aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={navSearch}
                onChange={(event) => setNavSearch(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Buscar módulo..."
                aria-label="Buscar un módulo del menú"
              />
              {navSearch && <button type="button" className="mesa-sidebar-search-clear" onClick={() => { setNavSearch(''); searchRef.current?.focus(); }} aria-label="Limpiar búsqueda"><X /></button>}
            </div>
            {noResults && <div className="mesa-sidebar-search-empty">No se encontraron módulos</div>}
          </div>

          <nav className="mesa-side-nav" aria-label="Módulos de Mesa de Ayuda">
            <button type="button" className="mesa-nav-button mesa-nav-quick" onClick={handleQuickAction} data-sidebar-view="true">
              <span className="mesa-nav-icon"><Plus /></span>
              <span className="mesa-nav-label">{currentUser.role === 'Usuario' ? 'Crear solicitud' : 'Crear ticket'}</span>
            </button>

            <button
              type="button"
              id={currentUser.role === 'Usuario' ? 'nav-portal' : 'nav-dashboard'}
              className={`mesa-nav-button mesa-nav-primary ${activeTab === (currentUser.role === 'Usuario' ? 'portal' : 'dashboard') ? 'is-active' : ''}`}
              onClick={() => navigate(currentUser.role === 'Usuario' ? 'portal' : 'dashboard')}
              data-sidebar-view="true"
            >
              <span className="mesa-nav-icon">{currentUser.role === 'Usuario' ? <UserRound /> : <LayoutDashboard />}</span>
              <span className="mesa-nav-label">{currentUser.role === 'Usuario' ? 'Mis solicitudes' : 'Dashboard'}</span>
            </button>

            {visibleGroups.map((group) => {
              const forcedOpen = !!navSearch.trim();
              const expanded = forcedOpen || openGroup === group.id || previewGroup === group.id;
              return (
                <section
                  key={group.id}
                  className={`mesa-nav-accordion ${expanded ? 'is-open' : ''} ${previewGroup === group.id ? 'is-preview' : ''} ${forcedOpen ? 'is-search-open' : ''}`}
                  onMouseEnter={() => handleGroupEnter(group.id)}
                  onMouseLeave={() => handleGroupLeave(group.id)}
                >
                  <button
                    type="button"
                    className="mesa-nav-button mesa-nav-group-toggle"
                    aria-label={group.label}
                    aria-expanded={expanded}
                    aria-controls={`mesa-nav-group-${group.id}`}
                    onClick={() => setGroupOpen(group.id)}
                  >
                    <span className="mesa-nav-icon">{group.icon}</span>
                    <span className="mesa-nav-label">{group.label}</span>
                    <ChevronRight className="mesa-nav-caret" />
                  </button>
                  <div className="mesa-nav-group-panel" id={`mesa-nav-group-${group.id}`}>
                    <div className="mesa-nav-group-inner">
                      <div className="mesa-nav-flyout-title">{group.label}</div>
                      {group.items.map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          id={`nav-${item.id}`}
                          className={`mesa-nav-button mesa-nav-child ${activeTab === item.id ? 'is-active' : ''}`}
                          onClick={() => navigate(item.id)}
                          data-sidebar-view="true"
                        >
                          <span className="mesa-nav-icon">{item.icon}</span>
                          <span className="mesa-nav-label">{item.label}</span>
                          {item.id === 'problems' && problems.filter((problem) => problem.status !== 'Resuelto').length > 0 && <span className="mesa-nav-count">{problems.filter((problem) => problem.status !== 'Resuelto').length}</span>}
                          {item.id === 'incidents' && majorIncidents.filter((incident) => incident.status !== 'Resuelto').length > 0 && <span className="mesa-nav-count">{majorIncidents.filter((incident) => incident.status !== 'Resuelto').length}</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              );
            })}
          </nav>
        </div>

        <div className="mesa-sidebar-bottom">
          <button type="button" className="mesa-side-user" onClick={() => navigate(currentUser.role === 'Usuario' ? 'portal' : 'personal')}>
            <span className="mesa-side-avatar">{currentUser.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>
            <span className="mesa-side-user-copy">
              <b>{currentUser.name}</b>
              <small>{currentUser.role}</small>
              <small>{profileMeta}</small>
              <small>{authMeta}</small>
            </span>
          </button>

          <button type="button" className="mesa-side-secondary" onClick={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')} title="Cambiar apariencia">
            {theme === 'dark' ? <Sun /> : <Moon />}
            <span>{theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}</span>
          </button>
          <button type="button" className="mesa-side-secondary" onClick={() => navigate(currentUser.role === 'Usuario' ? 'portal' : 'personal')}>
            <UserRound /><span>Mi perfil</span>
          </button>
          {currentUser.role === 'Administrador' && <button type="button" className="mesa-side-secondary" onClick={() => navigate('admin')}>
            <Settings /><span>Administración</span>
          </button>}
          <button type="button" className="mesa-side-secondary mesa-side-logout" onClick={() => window.dispatchEvent(new Event('helpdesk:logout'))}>
            <LogOut /><span>Cerrar sesión</span>
          </button>
        </div>
      </aside>
    </>
  );
};

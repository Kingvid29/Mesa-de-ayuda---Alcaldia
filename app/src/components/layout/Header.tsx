import React, { useState } from 'react';
import { 
  Search, 
  Bell, 
  Plus, 
  RefreshCw, 
  Sparkles, 
  Mail, 
  Shield, 
  UserCheck, 
  Laptop, 
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';
import { Menu as MenuIcon } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { UserRole } from '../../types';
import { writePreference } from '../../lib/storage';
import { useOperations } from '../../context/OperationsContext';

export const Header: React.FC = () => {
  const { 
    currentUser, 
    setCurrentUser, 
    users, 
    notifications: allNotifications,
    markNotificationRead, 
    markAllNotificationsRead,
    setIsGlobalSearchOpen,
    setIsNewTicketOpen,
    syncOutlookEmails,
    setSelectedTicketId,
    setActiveTab
  } = useHelpDesk();
  const { visibleTickets } = useOperations();
  const notifications = allNotifications.filter(item => ['Administrador', 'Supervisor', 'Mesa de Ayuda'].includes(currentUser.role) || (item.ticketId && visibleTickets.some(ticket => ticket.id === item.ticketId)));

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isSyncingEmail, setIsSyncingEmail] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isPortalUser = currentUser.role === 'Usuario';

  const handleSyncEmail = async () => {
    setIsSyncingEmail(true);
    try {
      const res = await syncOutlookEmails();
      setSyncFeedback(`Demostración: ${res.newCount} correo(s) de prueba. Sin conexión a M365.`);
      setTimeout(() => setSyncFeedback(null), 3500);
    } catch {
      setSyncFeedback('Error al sincronizar buzón Graph API');
      setTimeout(() => setSyncFeedback(null), 3000);
    } finally {
      setIsSyncingEmail(false);
    }
  };

  const getRoleBadgeColor = (role: UserRole) => {
    switch (role) {
      case 'Administrador': return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
      case 'Supervisor': return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'Técnico': return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
      case 'Mesa de Ayuda': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'Usuario': return 'bg-slate-500/10 text-slate-400 border-slate-500/30';
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 backdrop-blur-md lg:px-6">
      {/* Left: Quick Search trigger */}
      <div className="flex items-center gap-3">
        <button type="button" className="mesa-mobile-menu-trigger" onClick={() => window.dispatchEvent(new Event('helpdesk:toggle-mobile-menu'))} aria-label="Abrir menú"><MenuIcon className="h-5 w-5" /></button>
        {isPortalUser ? (
          <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 text-xs text-slate-400 sm:px-3.5">
            <Shield className="h-4 w-4 text-emerald-400" />
            <span className="hidden sm:inline">Portal seguro de solicitudes</span>
          </div>
        ) : (
          <button
            id="btn-global-search"
            onClick={() => setIsGlobalSearchOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/60 px-0 text-xs text-slate-400 shadow-inner transition hover:border-slate-600 hover:bg-slate-800 hover:text-slate-200 sm:w-64 sm:justify-between sm:px-3.5 lg:w-80"
            aria-label="Buscar tickets, sedes y técnicos"
          >
            <span className="flex items-center gap-2">
              <Search className="h-4 w-4 text-slate-400" />
              <span className="hidden sm:inline">Buscar tickets, sedes, técnicos...</span>
            </span>
            <kbd className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 md:inline">
              Ctrl K
            </kbd>
          </button>
        )}

        {/* Sync feedback badge */}
        {syncFeedback && (
          <span className="hidden items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300 md:flex animate-pulse">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {syncFeedback}
          </span>
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2.5">
        {/* Sync M365 Outlook Mailbox button */}
        {!isPortalUser && <button
          id="btn-sync-m365"
          onClick={handleSyncEmail}
          disabled={isSyncingEmail}
          title="Simulador local de correo; Microsoft Graph no está conectado"
          className="flex h-9 items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/70 px-3 text-xs font-medium text-slate-300 transition hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-300 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-blue-400 ${isSyncingEmail ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">M365 · Demo</span>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
        </button>}

        {/* Create Ticket button */}
        {!isPortalUser && <button
          id="btn-new-ticket"
          onClick={() => setIsNewTicketOpen(true)}
          className="flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Nuevo Ticket</span>
        </button>}

        {/* Notification Bell */}
        {!isPortalUser && <div className="relative">
          <button
            id="btn-notifications-toggle"
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-800/70 text-slate-300 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-slate-900">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-700 bg-slate-900/95 p-3 shadow-2xl backdrop-blur-xl z-50">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 px-1">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-blue-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Notificaciones en Vivo
                  </span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[10px] font-bold text-blue-300">
                      {unreadCount} nuevas
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={() => notifications.filter(item => !item.read).forEach(item => markNotificationRead(item.id))}
                    className="text-[11px] text-blue-400 hover:underline"
                  >
                    Marcar leídas
                  </button>
                )}
              </div>

              <div className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No tienes notificaciones pendientes.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.ticketId) {
                          setSelectedTicketId(n.ticketId);
                        } else if (n.visitId) {
                          setActiveTab('visits');
                        }
                        setIsNotificationsOpen(false);
                      }}
                      className={`cursor-pointer rounded-xl border p-2.5 transition ${
                        n.read
                          ? 'border-slate-800/60 bg-slate-800/20 text-slate-400 hover:bg-slate-800/40'
                          : 'border-blue-500/30 bg-blue-950/30 text-slate-200 hover:bg-blue-900/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-200">
                          {n.title}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                        {n.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>}

        {/* User Profile & Role Switcher (RBAC Showcase) */}
        <div className="relative ml-1">
          <button
            id="btn-user-profile"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/80 p-1.5 pr-2.5 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
              {currentUser.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="hidden text-left sm:block">
              <div className="text-xs font-semibold text-slate-200 leading-none">
                {currentUser.name}
              </div>
              <span className={`inline-block mt-1 text-[9px] font-semibold uppercase px-1.5 py-0.2 rounded border ${getRoleBadgeColor(currentUser.role)}`}>
                {currentUser.role}
              </span>
            </div>
          </button>

          {/* Role Switching Dropdown */}
          {isUserMenuOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-700 bg-slate-900 p-2.5 shadow-2xl backdrop-blur-xl z-50">
              <div className="border-b border-slate-800 pb-2 px-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Cambiar Rol de Prueba (RBAC)
                </span>
                <p className="text-[11px] text-slate-500">
                  Selecciona un usuario para simular permisos reales.
                </p>
              </div>

              <div className="mt-2 space-y-1">
                {users.filter(u => u.active).map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      setCurrentUser(u);
                      setActiveTab(u.role === 'Usuario' ? 'portal' : 'dashboard');
                      writePreference('helpdesk_session_user', u.id);
                      setIsUserMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      currentUser.id === u.id
                        ? 'bg-blue-600/20 text-blue-300 font-semibold border border-blue-500/30'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <div>
                      <div className="font-medium leading-none">{u.name}</div>
                      <div className="text-[10px] text-slate-500 mt-1">{u.department}</div>
                    </div>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded border ${getRoleBadgeColor(u.role)}`}>
                      {u.role}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

import React, { lazy, Suspense, useEffect, useState } from 'react';
import { ActiveTab, HelpDeskProvider, useHelpDesk } from './context/HelpDeskContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { DashboardView } from './components/dashboard/DashboardView';
import { TicketsListView } from './components/tickets/TicketsListView';
import { TicketDetailModal } from './components/tickets/TicketDetailModal';
import { NewTicketModal } from './components/tickets/NewTicketModal';
import { ExternalVisitsView } from './components/visits/ExternalVisitsView';
import { EmailInboxView } from './components/email/EmailInboxView';
import { LocationsView } from './components/locations/LocationsView';
import { KnowledgeBaseView } from './components/knowledge/KnowledgeBaseView';
import { AIAssistantWidget } from './components/ai/AIAssistantWidget';
import { AIEngineView } from './components/ai/AIEngineView';
import { GlobalSearchModal } from './components/search/GlobalSearchModal';
import { OperationsProvider } from './context/OperationsContext';
import { AuthenticationGate } from './components/auth/AuthenticationGate';
import { AttentionCenterView, ApprovalsView, FollowUpView, PersonalView, ReportsView, UserPortalView } from './components/advanced/WorkflowViews';
import { AutomationRulesView, IncidentsView, ProblemsView, ServiceCatalogView } from './components/advanced/ServiceManagementViews';

// Charts and administration are loaded when opened, not during initial sign-in.
const AnalyticsView = lazy(() => import('./components/analytics/AnalyticsView').then(module => ({ default: module.AnalyticsView })));
const AdminView = lazy(() => import('./components/admin/AdminView').then(module => ({ default: module.AdminView })));
const AuditView = lazy(() => import('./components/audit/AuditView').then(module => ({ default: module.AuditView })));
const RegistryView = lazy(() => import('./components/registry/RegistryView').then(module => ({ default: module.RegistryView })));

const AppContent: React.FC = () => {
  const { activeTab, selectedTicketId, setSelectedTicketId, currentUser } = useHelpDesk();
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    const onError = () => setStorageError(true);
    window.addEventListener('helpdesk:storage-error', onError);
    return () => window.removeEventListener('helpdesk:storage-error', onError);
  }, []);
  const roleTabs: Record<typeof currentUser.role, ActiveTab[]> = {
    Administrador: ['dashboard', 'attention', 'tickets', 'personal', 'visits', 'email', 'ai-engine', 'followup', 'approvals', 'problems', 'incidents', 'catalog', 'registry', 'locations', 'knowledge', 'rules', 'reports', 'analytics', 'admin', 'audit'],
    Supervisor: ['dashboard', 'attention', 'tickets', 'personal', 'visits', 'email', 'ai-engine', 'approvals', 'problems', 'incidents', 'catalog', 'registry', 'locations', 'knowledge', 'reports', 'analytics', 'audit'],
    Técnico: ['dashboard', 'attention', 'tickets', 'personal', 'visits', 'email', 'ai-engine', 'problems', 'incidents', 'catalog', 'registry', 'locations', 'knowledge', 'reports', 'analytics'],
    'Mesa de Ayuda': ['dashboard', 'attention', 'tickets', 'personal', 'visits', 'email', 'ai-engine', 'problems', 'incidents', 'catalog', 'registry', 'locations', 'knowledge', 'reports', 'analytics'],
    Usuario: ['portal'],
  };
  const effectiveTab = roleTabs[currentUser.role].includes(activeTab)
    ? activeTab
    : currentUser.role === 'Usuario' ? 'portal' : 'dashboard';

  const renderActiveView = () => {
    switch (effectiveTab) {
      case 'dashboard':
        return <DashboardView />;
      case 'attention':
        return <AttentionCenterView />;
      case 'tickets':
        return <TicketsListView />;
      case 'personal':
        return <PersonalView />;
      case 'visits':
        return <ExternalVisitsView />;
      case 'email':
        return <EmailInboxView />;
      case 'ai-engine':
        return <AIEngineView />;
      case 'followup':
        return <FollowUpView />;
      case 'approvals':
        return <ApprovalsView />;
      case 'problems':
        return <ProblemsView />;
      case 'incidents':
        return <IncidentsView />;
      case 'catalog':
        return <ServiceCatalogView />;
      case 'registry':
        return <RegistryView />;
      case 'locations':
        return <LocationsView />;
      case 'knowledge':
        return <KnowledgeBaseView />;
      case 'rules':
        return <AutomationRulesView />;
      case 'reports':
        return <ReportsView />;
      case 'portal':
        return <UserPortalView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'admin':
        return <AdminView />;
      case 'audit':
        return <AuditView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="helpdesk-app h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 font-sans antialiased selection:bg-blue-600 selection:text-white">
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main App Canvas */}
      <div className="helpdesk-main flex h-screen flex-col overflow-hidden">
        {/* Sticky Header */}
        <Header />

        {/* Scrollable View Area */}
        <main key={currentUser.id} className="flex-1 overflow-y-auto bg-slate-950/60 pb-16">
          {storageError && <div role="alert" className="m-4 rounded-xl border border-amber-500 bg-amber-950 p-4 text-sm text-amber-100">No se pudieron guardar los últimos cambios en este navegador. Conserva esta sesión abierta y exporta los reportes antes de recargar.</div>}
          <Suspense fallback={<p role="status" className="p-6 text-slate-400">Cargando módulo…</p>}>{renderActiveView()}</Suspense>
        </main>
      </div>

      {/* Modals & Overlays */}
      {selectedTicketId && (
        <TicketDetailModal
          key={`${currentUser.id}:${selectedTicketId}`}
          ticketId={selectedTicketId}
          onClose={() => setSelectedTicketId(null)}
        />
      )}

      <NewTicketModal key={`new:${currentUser.id}`} />
      <GlobalSearchModal key={`search:${currentUser.id}`} />
      {currentUser.role !== 'Usuario' && <AIAssistantWidget key={currentUser.id} />}
    </div>
  );
};

export default function App() {
  return (
    <HelpDeskProvider>
      <AuthenticationGate>
        <OperationsProvider>
          <AppContent />
        </OperationsProvider>
      </AuthenticationGate>
    </HelpDeskProvider>
  );
}

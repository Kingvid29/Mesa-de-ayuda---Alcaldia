import React, { useState } from 'react';
import { 
  Shield, 
  Lock, 
  Users, 
  Wrench, 
  Settings2, 
  Mail, 
  Sparkles, 
  Plus, 
  Edit2, 
  Trash2, 
  Check, 
  AlertTriangle,
  MoveUp,
  MoveDown,
  Power
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { ServiceItem, User, Technician } from '../../types';

export const AdminView: React.FC = () => {
  const { 
    currentUser, 
    users, 
    saveUser, 
    technicians, 
    services, 
    saveService, 
    deleteService, 
    toggleServiceStatus,
    setActiveTab
  } = useHelpDesk();

  const [activeAdminTab, setActiveAdminTab] = useState<'services' | 'users' | 'graph' | 'ai'>('services');

  // New service state
  const [isEditingService, setIsEditingService] = useState<ServiceItem | null>(null);
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState('Hardware');
  const [newServiceSla, setNewServiceSla] = useState(4);
  const [newServiceRequiresVisit, setNewServiceRequiresVisit] = useState(false);

  // M365 Config simulated state
  const [tenantId, setTenantId] = useState('72f988bf-86f1-41af-91ab-2d7cd011db47');
  const [clientId, setClientId] = useState('a9b8c7d6-e5f4-4321-ba98-fedcba098765');
  const [monitoredMailbox, setMonitoredMailbox] = useState('soporte.ti@empresa.com');
  const [configSaved, setConfigSaved] = useState(false);

  // AI config state
  const [aiModel, setAiModel] = useState('gemini-3.8-flash');
  const [aiTemperature, setAiTemperature] = useState(0.2);
  const [autoDetectVisits, setAutoDetectVisits] = useState(true);

  // RBAC verification (Section 14: "Solo usuarios autorizados podrán acceder")
  if (currentUser.role !== 'Administrador') {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center p-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-rose-500/30 bg-rose-950/30 text-rose-400 mb-4 shadow-2xl">
          <Lock className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-white">
          Acceso Restringido: Módulo /admin
        </h2>
        <p className="mt-2 text-xs text-slate-400 max-w-md leading-relaxed">
          Esta ruta está protegida mediante control de acceso basado en roles (RBAC). El usuario actual (<strong className="text-slate-200">{currentUser.name}</strong>) tiene el rol de <span className="text-amber-400 font-semibold">{currentUser.role}</span>.
        </p>
        <p className="mt-1 text-[11px] text-slate-500">
          Para acceder, utiliza el selector de usuario en la barra superior y selecciona al Administrador.
        </p>
        <button
          onClick={() => setActiveTab('dashboard')}
          className="mt-6 rounded-xl bg-slate-800 px-5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
        >
          Volver al Dashboard
        </button>
      </div>
    );
  }

  const handleCreateOrUpdateService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim()) return;

    if (isEditingService) {
      saveService({
        ...isEditingService,
        name: newServiceName,
        category: newServiceCategory,
        slaHours: newServiceSla,
        requiresVisitDefault: newServiceRequiresVisit,
        requiresPhysicalVisitProbability: newServiceRequiresVisit ? 0.9 : 0.1,
      });
      setIsEditingService(null);
    } else {
      const newServ: ServiceItem = {
        id: `SRV-0${services.length + 1}`,
        name: newServiceName,
        category: newServiceCategory,
        slaHours: newServiceSla,
        requiresVisitDefault: newServiceRequiresVisit,
        requiresPhysicalVisitProbability: newServiceRequiresVisit ? 0.9 : 0.1,
        active: true,
        order: services.length + 1,
        description: `Servicio técnico gestionado por Mesa de Ayuda TI.`,
      };
      saveService(newServ);
    }

    setNewServiceName('');
    setNewServiceSla(4);
    setNewServiceRequiresVisit(false);
  };

  const handleStartEditService = (serv: ServiceItem) => {
    setIsEditingService(serv);
    setNewServiceName(serv.name);
    setNewServiceCategory(serv.category);
    setNewServiceSla(serv.slaHours || 4);
    setNewServiceRequiresVisit((serv.requiresPhysicalVisitProbability ?? 0) > 0.5 || !!serv.requiresVisitDefault);
  };

  return (
    <div className="space-y-6 p-4 lg:p-8">
      {/* Top Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-rose-400 font-bold text-xs uppercase tracking-wider">
            <Lock className="h-4 w-4" />
            <span>Zona Protegida • /admin</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white lg:text-2xl mt-1">
            Panel de Administración del Sistema
          </h1>
          <p className="text-xs text-slate-400">
            Configuración global de servicios, credenciales de Microsoft Graph API, parámetros de IA y control de usuarios.
          </p>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex border-b border-slate-800">
        <button
          onClick={() => setActiveAdminTab('services')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
            activeAdminTab === 'services'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Settings2 className="h-4 w-4" />
          <span>Catálogo de Servicios ({services.length})</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('users')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
            activeAdminTab === 'users'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Usuarios & Técnicos ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('graph')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
            activeAdminTab === 'graph'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Mail className="h-4 w-4" />
          <span>Integración Microsoft Graph API</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('ai')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
            activeAdminTab === 'ai'
              ? 'border-blue-500 text-blue-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>Parámetros de IA (Gemini)</span>
        </button>
      </div>

      {/* TAB: Services Management (Section 14: Crear, editar, eliminar, ordenar, activar/desactivar) */}
      {activeAdminTab === 'services' && (
        <div className="space-y-6">
          {/* Create/Edit Form */}
          <form
            onSubmit={handleCreateOrUpdateService}
            className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl space-y-4"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {isEditingService ? `Editando Servicio: ${isEditingService.id}` : 'Crear Nuevo Servicio TI'}
            </h3>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="text-[10px] font-bold text-slate-400 block mb-1">Nombre del Servicio *</label>
                <input
                  type="text"
                  required
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  placeholder="Ej: Mantenimiento Preventivo de Servidores"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">Categoría</label>
                <select
                  value={newServiceCategory}
                  onChange={(e) => setNewServiceCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                >
                  <option value="Hardware">Hardware</option>
                  <option value="Colaboración">Colaboración</option>
                  <option value="Redes">Redes</option>
                  <option value="Identidad y Accesos">Identidad y Accesos</option>
                  <option value="Audiovisual">Audiovisual</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">SLA (Horas)</label>
                <input
                  type="number"
                  min={1}
                  max={72}
                  value={newServiceSla}
                  onChange={(e) => setNewServiceSla(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newServiceRequiresVisit}
                  onChange={(e) => setNewServiceRequiresVisit(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-950 text-blue-600"
                />
                <span>Requiere habitualmente salida técnica física a sede</span>
              </label>

              <div className="flex items-center gap-2">
                {isEditingService && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingService(null);
                      setNewServiceName('');
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-300"
                  >
                    Cancelar Edición
                  </button>
                )}
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  {isEditingService ? 'Actualizar Servicio' : 'Guardar Nuevo Servicio'}
                </button>
              </div>
            </div>
          </form>

          {/* Services Table */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 shadow-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">ID / Orden</th>
                  <th className="px-4 py-3">Nombre del Servicio</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">SLA</th>
                  <th className="px-4 py-3">Salida Técnica</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {services.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono text-blue-400">{s.id}</td>
                    <td className="px-4 py-3 font-semibold text-slate-200">{s.name}</td>
                    <td className="px-4 py-3 text-slate-400">{s.category}</td>
                    <td className="px-4 py-3 text-slate-300 font-mono">{s.slaHours} hrs</td>
                    <td className="px-4 py-3">
                      {s.requiresPhysicalVisitProbability > 0.5 ? (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] text-amber-300">
                          Alta Probabilidad
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[10px]">Remoto</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => toggleServiceStatus(s.id)}
                        className={`flex items-center gap-1 text-[11px] font-semibold ${
                          s.active ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        <Power className="h-3 w-3" />
                        <span>{s.active ? 'Activo' : 'Inactivo'}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleStartEditService(s)}
                          className="p-1 text-slate-400 hover:text-blue-400"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => deleteService(s.id)}
                          className="p-1 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: Users & Technicians */}
      {activeAdminTab === 'users' && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 shadow-xl overflow-hidden p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4">
            Gestión de Usuarios y Roles RBAC
          </h3>
          <div className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 p-4"
              >
                <div>
                  <div className="font-semibold text-xs text-slate-200">{u.name}</div>
                  <div className="text-[11px] text-slate-400">{u.email} • {u.department}</div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-blue-300">
                    {u.role}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-emerald-400" title="Usuario Activo"></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Microsoft Graph Config */}
      {activeAdminTab === 'graph' && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl space-y-4 max-w-2xl">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Credenciales de Microsoft Graph API (Microsoft Entra ID)
          </h3>
          <p className="text-xs text-slate-400">
            Configuración del webhook o pooling del buzón de Mesa de Ayuda corporativo.
          </p>

          <div>
            <label className="text-[10px] font-bold text-slate-400 block mb-1">Tenant ID (Directorio)</label>
            <input
              type="text"
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-200"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 block mb-1">Client ID (Aplicación)</label>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-slate-200"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 block mb-1">Buzón Supervisado</label>
            <input
              type="email"
              value={monitoredMailbox}
              onChange={(e) => setMonitoredMailbox(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
            />
          </div>

          <div className="pt-2">
            <button
              onClick={() => {
                setConfigSaved(true);
                setTimeout(() => setConfigSaved(false), 3000);
              }}
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-500"
            >
              {configSaved ? 'Configuración Guardada' : 'Guardar Configuración'}
            </button>
          </div>
        </div>
      )}

      {/* TAB: AI Config */}
      {activeAdminTab === 'ai' && (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl space-y-4 max-w-2xl">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Parámetros del Motor de IA (Google Gemini)
          </h3>
          <p className="text-xs text-slate-400">
            Control del modelo @google/genai en el servidor backend.
          </p>

          <div>
            <label className="text-[10px] font-bold text-slate-400 block mb-1">Modelo Activo</label>
            <input
              type="text"
              readOnly
              value={aiModel}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-indigo-400"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 block mb-1">Temperatura de Respuesta ({aiTemperature})</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={aiTemperature}
              onChange={(e) => setAiTemperature(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>

          <div className="pt-2">
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={autoDetectVisits}
                onChange={(e) => setAutoDetectVisits(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-blue-600"
              />
              <span>Detección automática de salidas técnicas presenciales activada</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};

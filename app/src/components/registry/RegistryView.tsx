import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  Link2,
  Mail,
  Monitor,
  Plus,
  Search,
  UserRound,
  Users,
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import {
  employeeAssets,
  findEmployeeById,
  formatRegistryAsset,
  RegistryTicketPrefill,
  searchAssets,
  searchEmployees,
} from '../../lib/registry';
import { AssetRecord, EmployeeRecord } from '../../types';
import { readPreference, writePreference } from '../../lib/storage';

const PAGE_SIZE = 20;

export const RegistryView: React.FC = () => {
  const {
    employees,
    assets,
    registryStatus,
    registryError,
    loadRegistry,
    setIsNewTicketOpen,
  } = useHelpDesk();
  const [mode, setMode] = useState<'employees' | 'assets'>('employees');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<AssetRecord | null>(null);

  useEffect(() => {
    void loadRegistry();
  }, [loadRegistry]);

  useEffect(() => {
    if (!employees.length) return;
    const pendingSelection = readPreference('helpdesk_registry_selection');
    if (pendingSelection) {
      setMode('employees');
      const employee = employees.find((item) => item.id === pendingSelection);
      if (employee) setSelectedEmployee(employee);
      writePreference('helpdesk_registry_selection', null);
    }
  }, [employees]);

  const linkedAssetCount = useMemo(() => {
    const ids = new Set(employees.map((employee) => employee.idNumber));
    return assets.filter((asset) => asset.employeeId && ids.has(asset.employeeId)).length;
  }, [assets, employees]);

  const rows = useMemo(() => {
    if (!query.trim()) return mode === 'employees' ? employees : assets;
    return mode === 'employees'
      ? searchEmployees(employees, query, employees.length)
      : searchAssets(assets, query, assets.length);
  }, [assets, employees, mode, query]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openEmployee = (employee: EmployeeRecord) => {
    setSelectedEmployee(employee);
    setSelectedAsset(null);
  };

  const openAsset = (asset: AssetRecord) => {
    setSelectedAsset(asset);
    setSelectedEmployee(asset.employeeId ? findEmployeeById(employees, asset.employeeId) || null : null);
  };

  const createTicket = (employee?: EmployeeRecord, asset?: AssetRecord) => {
    const detail: RegistryTicketPrefill = { employee, asset };
    setIsNewTicketOpen(true);
    window.setTimeout(() => window.dispatchEvent(new CustomEvent<RegistryTicketPrefill>('helpdesk:registry-prefill', { detail })), 0);
  };

  const changeMode = (nextMode: 'employees' | 'assets') => {
    setMode(nextMode);
    setPage(1);
    setSelectedEmployee(null);
    setSelectedAsset(null);
  };

  if (registryStatus === 'idle' || registryStatus === 'loading') {
    return <div className="flex min-h-[70vh] items-center justify-center p-8"><div className="text-center"><div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" /><p className="mt-3 text-xs text-slate-400">Cargando directorio institucional e inventario…</p></div></div>;
  }

  if (registryStatus === 'error') {
    return <div className="mx-auto max-w-xl p-8"><div className="rounded-3xl border border-rose-500/30 bg-rose-500/10 p-6 text-center"><AlertTriangle className="mx-auto h-8 w-8 text-rose-400" /><h1 className="mt-3 text-base font-bold text-white">No se pudo cargar el registro</h1><p className="mt-2 text-xs text-rose-200/80">{registryError}</p><button type="button" onClick={() => void loadRegistry()} className="mt-4 rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white">Reintentar</button></div></div>;
  }

  return (
    <div className="mx-auto max-w-[1700px] space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-400"><Link2 className="h-4 w-4" /> Registro operativo</div>
          <h1 className="text-2xl font-bold text-white">Directorio y activos</h1>
          <p className="mt-1 max-w-3xl text-xs text-slate-400">Busca por nombre, cédula, correo, código, serie, IP o equipo y crea el ticket con los datos ya vinculados.</p>
        </div>
        <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-[10px] text-slate-400">Datos del 10/09/2026</span>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Summary icon={<Users />} label="Empleados" value={employees.length} classes="border-blue-500/25 bg-blue-500/10 text-blue-300" />
        <Summary icon={<Monitor />} label="Equipos" value={assets.length} classes="border-violet-500/25 bg-violet-500/10 text-violet-300" />
        <Summary icon={<Link2 />} label="Equipos vinculados" value={linkedAssetCount} classes="border-emerald-500/25 bg-emerald-500/10 text-emerald-300" />
        <Summary icon={<HardDrive />} label="Sin vínculo confirmado" value={assets.length - linkedAssetCount} classes="border-amber-500/25 bg-amber-500/10 text-amber-300" />
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/80 shadow-2xl">
        <div className="flex flex-col gap-3 border-b border-slate-800 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex rounded-xl border border-slate-700 bg-slate-950 p-1">
            <button type="button" onClick={() => changeMode('employees')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${mode === 'employees' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}>Empleados</button>
            <button type="button" onClick={() => changeMode('assets')} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${mode === 'assets' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}>Equipos</button>
          </div>
          <label className="relative block w-full max-w-xl">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={mode === 'employees' ? 'Nombre, cédula, correo o dirección…' : 'Código, serie, usuario, IP, MAC o hostname…'} className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-200 outline-none placeholder:text-slate-600 focus:border-blue-500" />
          </label>
        </div>

        <div className="grid min-h-[540px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="overflow-x-auto">
            {mode === 'employees' ? <EmployeeTable rows={visibleRows as EmployeeRecord[]} selectedId={selectedEmployee?.id} assets={assets} onSelect={openEmployee} onCreate={createTicket} /> : <AssetTable rows={visibleRows as AssetRecord[]} selectedId={selectedAsset?.id} employees={employees} onSelect={openAsset} onCreate={createTicket} />}
            {visibleRows.length === 0 && <div className="p-16 text-center text-xs text-slate-500">No hay coincidencias para “{query}”.</div>}
            <div className="flex items-center justify-between border-t border-slate-800 p-4 text-[10px] text-slate-500"><span>{rows.length.toLocaleString('es-PA')} resultado(s) · página {safePage} de {totalPages}</span><div className="flex gap-2"><button type="button" aria-label="Página anterior" disabled={safePage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-slate-700 p-1.5 text-slate-300 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button><button type="button" aria-label="Página siguiente" disabled={safePage >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))} className="rounded-lg border border-slate-700 p-1.5 text-slate-300 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button></div></div>
          </div>

          <aside className="border-t border-slate-800 bg-slate-950/40 p-5 2xl:border-l 2xl:border-t-0">
            {selectedAsset ? <AssetDetail asset={selectedAsset} employee={selectedEmployee || undefined} onCreate={() => createTicket(selectedEmployee || undefined, selectedAsset)} /> : selectedEmployee ? <EmployeeDetail employee={selectedEmployee} assets={assets} onAsset={openAsset} onCreate={() => createTicket(selectedEmployee)} /> : <div className="flex h-full min-h-72 flex-col items-center justify-center text-center"><UserRound className="h-10 w-10 text-slate-700" /><b className="mt-3 text-sm text-slate-400">Selecciona un registro</b><p className="mt-1 max-w-64 text-[10px] leading-relaxed text-slate-600">Aquí verás los datos útiles para soporte y podrás iniciar un ticket relacionado.</p></div>}
          </aside>
        </div>
      </section>
    </div>
  );
};

const Summary: React.FC<{ icon: React.ReactNode; label: string; value: number; classes: string }> = ({ icon, label, value, classes }) => <div className={`rounded-2xl border p-4 ${classes}`}><div className="flex items-center justify-between"><span className="text-xs text-slate-400">{label}</span><span className="[&>svg]:h-4 [&>svg]:w-4">{icon}</span></div><b className="mt-2 block text-2xl text-white">{value.toLocaleString('es-PA')}</b></div>;

const EmployeeTable: React.FC<{ rows: EmployeeRecord[]; selectedId?: string; assets: AssetRecord[]; onSelect: (employee: EmployeeRecord) => void; onCreate: (employee: EmployeeRecord) => void }> = ({ rows, selectedId, assets, onSelect, onCreate }) => <table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-slate-950/70 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Empleado</th><th className="px-4 py-3">Cédula</th><th className="px-4 py-3">Correo institucional</th><th className="px-4 py-3">Equipos</th><th className="px-4 py-3 text-right">Acción</th></tr></thead><tbody className="divide-y divide-slate-800">{rows.map((employee) => { const count = employeeAssets(employee, assets).length; return <tr key={employee.id} onClick={() => onSelect(employee)} className={`cursor-pointer transition hover:bg-blue-500/5 ${selectedId === employee.id ? 'bg-blue-500/10' : ''}`}><td className="px-4 py-3 font-semibold text-slate-200">{employee.name}</td><td className="px-4 py-3 text-slate-400">{employee.idNumber}</td><td className="px-4 py-3 text-slate-400">{employee.email || <span className="text-amber-400">Sin correo registrado</span>}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-[10px] ${count ? 'bg-emerald-500/10 text-emerald-300' : 'bg-slate-800 text-slate-500'}`}>{count} vinculado(s)</span></td><td className="px-4 py-3 text-right"><button type="button" onClick={(event) => { event.stopPropagation(); onCreate(employee); }} className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-blue-300 hover:bg-blue-500/20"><Plus className="mr-1 inline h-3 w-3" />Ticket</button></td></tr>; })}</tbody></table>;

const AssetTable: React.FC<{ rows: AssetRecord[]; selectedId?: string; employees: EmployeeRecord[]; onSelect: (asset: AssetRecord) => void; onCreate: (employee: EmployeeRecord | undefined, asset: AssetRecord) => void }> = ({ rows, selectedId, employees, onSelect, onCreate }) => <table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-slate-950/70 text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Código / equipo</th><th className="px-4 py-3">Usuario</th><th className="px-4 py-3">Área / ubicación</th><th className="px-4 py-3">Red</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3 text-right">Acción</th></tr></thead><tbody className="divide-y divide-slate-800">{rows.map((asset) => { const employee = asset.employeeId ? findEmployeeById(employees, asset.employeeId) : undefined; return <tr key={asset.id} onClick={() => onSelect(asset)} className={`cursor-pointer transition hover:bg-violet-500/5 ${selectedId === asset.id ? 'bg-violet-500/10' : ''}`}><td className="px-4 py-3"><b className="block text-slate-200">{asset.code}</b><span className="text-[10px] text-slate-500">{[asset.type, asset.brand, asset.model].filter(Boolean).join(' · ')}</span></td><td className="px-4 py-3"><span className="text-slate-300">{employee?.name || asset.assignedUser || 'Sin asignar'}</span><small className="block text-slate-600">{asset.employeeId || 'Sin cédula'}</small></td><td className="px-4 py-3 text-slate-400">{asset.area || 'Sin área'}<small className="block text-slate-600">{asset.location || 'Sin ubicación'}</small></td><td className="px-4 py-3 text-slate-400">{asset.hostname || 'Sin hostname'}<small className="block text-slate-600">{asset.ipAddress || 'Sin IP'}</small></td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-[10px] ${asset.status === 'Operativo' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'}`}>{asset.status}</span></td><td className="px-4 py-3 text-right"><button type="button" onClick={(event) => { event.stopPropagation(); onCreate(employee, asset); }} className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-blue-300 hover:bg-blue-500/20"><Plus className="mr-1 inline h-3 w-3" />Ticket</button></td></tr>; })}</tbody></table>;

const EmployeeDetail: React.FC<{ employee: EmployeeRecord; assets: AssetRecord[]; onAsset: (asset: AssetRecord) => void; onCreate: () => void }> = ({ employee, assets, onAsset, onCreate }) => { const linkedAssets = employeeAssets(employee, assets); return <div><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-300"><UserRound /></div><h2 className="mt-3 text-base font-bold text-white">{employee.name}</h2><p className="text-xs text-slate-500">Cédula {employee.idNumber}</p><div className="mt-4 space-y-2 text-xs"><p className="flex items-center gap-2 text-slate-300"><Mail className="h-3.5 w-3.5 text-slate-500" />{employee.email || 'Sin correo institucional'}</p><p className="flex items-start gap-2 text-slate-300"><Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />{employee.organizationalUnit || 'Sin dirección organizativa'}</p><p className="flex items-center gap-2 text-slate-300"><Monitor className="h-3.5 w-3.5 text-slate-500" />{linkedAssets.length} equipo(s) vinculado(s)</p></div><button type="button" onClick={onCreate} className="mt-5 w-full rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500"><Plus className="mr-1 inline h-4 w-4" />Crear ticket para este empleado</button><h3 className="mt-6 text-[10px] font-bold uppercase tracking-wider text-slate-500">Equipos vinculados</h3><div className="mt-2 space-y-2">{linkedAssets.length ? linkedAssets.map((asset) => <button type="button" key={asset.id} onClick={() => onAsset(asset)} className="w-full rounded-xl border border-slate-800 bg-slate-900 p-3 text-left hover:border-blue-500/40"><b className="text-xs text-slate-200">{asset.code}</b><span className="mt-1 block text-[10px] text-slate-500">{formatRegistryAsset(asset)}</span></button>) : <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-[10px] text-slate-600">No tiene equipos vinculados por cédula.</p>}</div></div>; };

const AssetDetail: React.FC<{ asset: AssetRecord; employee?: EmployeeRecord; onCreate: () => void }> = ({ asset, employee, onCreate }) => <div><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300"><Monitor /></div><h2 className="mt-3 text-base font-bold text-white">{asset.code}</h2><p className="text-xs text-slate-500">{[asset.type, asset.brand, asset.model].filter(Boolean).join(' · ')}</p><div className="mt-4 grid gap-3 text-xs"><Detail label="Usuario" value={employee?.name || asset.assignedUser || 'Sin asignar'} /><Detail label="Cédula" value={asset.employeeId || 'Sin vínculo'} /><Detail label="Serie" value={asset.serialNumber || 'No registrada'} /><Detail label="Hostname / IP" value={[asset.hostname, asset.ipAddress].filter(Boolean).join(' · ') || 'No registrado'} /><Detail label="Área" value={asset.area || 'No registrada'} /><Detail label="Ubicación" value={asset.location || 'No registrada'} /><Detail label="Sistema" value={asset.operatingSystem || 'No registrado'} /><Detail label="Especificaciones" value={[asset.cpu, asset.ram, asset.disk].filter(Boolean).join(' · ') || 'No registradas'} /></div><button type="button" onClick={onCreate} className="mt-5 w-full rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500"><Plus className="mr-1 inline h-4 w-4" />Crear ticket con este equipo</button></div>;

const Detail: React.FC<{ label: string; value: string }> = ({ label, value }) => <div><span className="block text-[9px] font-bold uppercase tracking-wider text-slate-600">{label}</span><span className="mt-0.5 block text-slate-300">{value}</span></div>;

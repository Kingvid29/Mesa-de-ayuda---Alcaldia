import React, { useState } from 'react';
import { 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  Legend, 
  CartesianGrid 
} from 'recharts';
import { 
  BarChart3, 
  TrendingUp, 
  Clock, 
  Truck, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { AnalyticsDeepDive } from './AnalyticsDeepDive';
import { useOperations } from '../../context/OperationsContext';
import { isDefinitivelyResolved } from '../../lib/ticketPolicy';
import { localDay, wasAttendedOn } from '../../lib/metrics';

export const AnalyticsView: React.FC = () => {
  const { tickets, externalVisits, technicians, locations } = useHelpDesk();
  const [timeRange, setTimeRange] = useState<'day' | 'week' | 'month'>('week');

  const { visibleTickets } = useOperations();
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (timeRange === 'week') start.setDate(start.getDate() - 6);
  if (timeRange === 'month') start.setDate(start.getDate() - 29);
  const dayKeys = Array.from({ length: timeRange === 'day' ? 1 : timeRange === 'week' ? 7 : 30 }, (_, index) => {
    const date = new Date(start); date.setDate(date.getDate() + index); return localDay(date);
  });
  const inRange = (value: string) => dayKeys.includes(localDay(value));
  const periodTickets = visibleTickets.filter(ticket => inRange(ticket.createdAt));
  const visibleIds = new Set(visibleTickets.map(ticket => ticket.id));
  const periodVisits = externalVisits.filter(visit => visibleIds.has(visit.ticketId) && inRange(visit.scheduledDate));
  const trendDataWeek = dayKeys.map(day => ({
    period: new Date(day + 'T12:00:00').toLocaleDateString('es-PA', { day: '2-digit', month: 'short' }),
    creados: visibleTickets.filter(ticket => localDay(ticket.createdAt) === day).length,
    resueltos: visibleTickets.filter(ticket => isDefinitivelyResolved(ticket) && localDay(ticket.closedAt || ticket.resolvedAt || '') === day).length,
    jornada: visibleTickets.filter(ticket => wasAttendedOn(ticket, day)).length,
    salidas: periodVisits.filter(visit => localDay(visit.scheduledDate) === day).length,
  }));
  const techPerformance = technicians.map(tech => ({
    name: tech.name,
    activos: visibleTickets.filter(ticket => ticket.assignedTechnicianId === tech.id && !isDefinitivelyResolved(ticket)).length,
    resueltos: visibleTickets.filter(ticket => ticket.assignedTechnicianId === tech.id && isDefinitivelyResolved(ticket) && inRange(ticket.closedAt || ticket.resolvedAt || '')).length,
  }));
  const palette = ['#3b82f6', '#06b6d4', '#8b5cf6', '#10b981', '#f59e0b', '#f43f5e'];
  const categories = new Map<string, number>();
  periodTickets.forEach(ticket => categories.set(ticket.category || 'Sin categoría', (categories.get(ticket.category || 'Sin categoría') || 0) + 1));
  const categoryData = [...categories].sort((a, b) => b[1] - a[1]).map(([name, value], index) => ({
    name, value, color: palette[index % palette.length], percent: Math.round(value / periodTickets.length * 100),
  }));
  const unresolved = periodVisits.filter(visit => visit.status === 'No resuelta');
  const causes = new Map<string, number>();
  unresolved.forEach(visit => {
    const reason = visit.visitResult?.unresolvedReason || 'Sin motivo documentado';
    causes.set(reason, (causes.get(reason) || 0) + 1);
  });
  const unresolvedCausesData = [...causes].map(([name, count], index) => ({ name, count, fill: palette[index % palette.length] }));
  const hourlyData = Array.from({ length: 24 }, (_, hour) => ({
    hour: String(hour).padStart(2, '0') + ':00',
    volumen: periodTickets.filter(ticket => new Date(ticket.createdAt).getHours() === hour).length,
  }));

  return (
    <div className="space-y-6 p-4 lg:p-8">
      <AnalyticsDeepDive />
      {/* Top Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white lg:text-2xl flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-blue-400" />
            <span>Módulo de Analítica & Indicadores Operativos</span>
          </h1>
          <p className="text-xs text-slate-400">
            Estadísticas consolidadas de demanda, efectividad de resolución y causas de fallas presenciales.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            onClick={() => setTimeRange('day')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              timeRange === 'day' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Día
          </button>
          <button
            onClick={() => setTimeRange('week')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              timeRange === 'week' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Semana
          </button>
          <button
            onClick={() => setTimeRange('month')}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              timeRange === 'month' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Mes
          </button>
        </div>
      </div>

      {/* Row 1: Volume Trend & Category Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Trend chart (8 cols) */}
        <div className="lg:col-span-8 rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white">
                Tendencia de Tickets Creados vs Resueltos
              </h3>
              <p className="text-[11px] text-slate-400">
                Cierres definitivos y atención de jornada separados, en el período seleccionado.
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendDataWeek} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="period" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Line type="monotone" dataKey="creados" name="Creados" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="resueltos" name="Resueltos" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="jornada" name="Atendidos en jornada / revisión" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="salidas" name="Salidas Técnicas" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category breakdown (4 cols) */}
        <div className="lg:col-span-4 rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Servicios de Mayor Demanda</h3>
            <p className="text-[11px] text-slate-400">Distribución porcentual por categoría.</p>
          </div>

          <div className="h-52 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 text-[11px]">
            {!categoryData.length && <p className="text-slate-400">Sin tickets recibidos en este período.</p>}
            {categoryData.map((cat, i) => (
              <div key={i} className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full inline-block" style={{ backgroundColor: cat.color }}></span>
                  {cat.name}
                </span>
                <span className="font-bold">{cat.percent}% · {cat.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Technician Performance & Hourly Peak */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Technicians Productivity */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white">Rendimiento y Cierre por Técnico</h3>
            <p className="text-[11px] text-slate-400">Comparativa de tickets activos vs histórico resueltos.</p>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={techPerformance} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                <Bar dataKey="activos" name="Tickets Activos" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resueltos" name="Tickets Resueltos" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Hourly Volume Peaks */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-white">Pico Horario de Recepción de Casos</h3>
            <p className="text-[11px] text-slate-400">Horas con mayor flujo de llamadas y correos de soporte.</p>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="hour" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '12px' }}
                />
                <Bar dataKey="volumen" name="Solicitudes Recibidas" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Unresolved Visits Root Cause Analysis */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="h-5 w-5 text-rose-400" />
          <div>
            <h3 className="text-sm font-bold text-white">
              Causas de Salidas Técnicas No Resueltas (Seguimiento Obligatorio)
            </h3>
            <p className="text-[11px] text-slate-400">
              Análisis de impedimentos en sitio físico para abastecimiento preventivo de herramientas y repuestos.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-5">
          {!unresolvedCausesData.length && <p className="text-sm text-slate-400 sm:col-span-5">No hay visitas pendientes de solución en este período.</p>}
          {unresolvedCausesData.map((item, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-center">
              <div className="text-2xl font-bold font-mono" style={{ color: item.fill }}>
                {item.count}
              </div>
              <div className="text-xs font-semibold text-slate-200 mt-1">{item.name}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {Math.round((item.count / unresolved.length) * 100)}% de visitas con seguimiento
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

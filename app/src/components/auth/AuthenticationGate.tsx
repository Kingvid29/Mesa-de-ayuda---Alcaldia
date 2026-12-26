import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Headphones, KeyRound, Moon, ShieldCheck, UserRound } from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { User } from '../../types';
import { readPreference, writePreference } from '../../lib/storage';

export const AuthenticationGate: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { users, currentUser, setCurrentUser, setActiveTab } = useHelpDesk();
  const [authenticated, setAuthenticated] = useState(() => users.some(user => user.active && user.id === readPreference('helpdesk_session_user')));
  const [tab, setTab] = useState<'ad' | 'admin'>('ad');
  const [username, setUsername] = useState('david.ramos');
  const [password, setPassword] = useState('');
  const [adminName, setAdminName] = useState('Administrador Local');
  const [error, setError] = useState('');

  useEffect(() => {
    const id = readPreference('helpdesk_session_user');
    const saved = users.find((user) => user.active && user.id === id);
    if (id && !saved) { writePreference('helpdesk_session_user', null); setAuthenticated(false); }
    if (saved && saved.id !== currentUser.id) setCurrentUser(saved);
  }, [currentUser.id, setCurrentUser, users]);

  useEffect(() => {
    const logout = () => { writePreference('helpdesk_session_user', null); setAuthenticated(false); setPassword(''); };
    window.addEventListener('helpdesk:logout', logout);
    return () => window.removeEventListener('helpdesk:logout', logout);
  }, []);

  const enter = (user: User) => {
    if (!user.active) { setError('Esta cuenta está desactivada.'); return; }
    setCurrentUser(user);
    setActiveTab(user.role === 'Usuario' ? 'portal' : 'dashboard');
    writePreference('helpdesk_session_user', user.id);
    setAuthenticated(true);
    setError('');
  };
  const loginAd = () => {
    const normalized = username.trim().toLowerCase();
    const user = users.find((candidate) => candidate.role !== 'Administrador' && (candidate.email.toLowerCase() === normalized || candidate.email.split('@')[0].toLowerCase() === normalized || candidate.adUsername?.toLowerCase() === normalized));
    if (!user || !password.trim()) { setError('Ingresa un usuario institucional válido y una contraseña de demostración.'); return; }
    enter(user);
  };
  const loginAdmin = () => {
    const admin = users.find((user) => user.role === 'Administrador');
    if (!admin) { setError('No existe una cuenta administrativa configurada.'); return; }
    enter({ ...admin, name: adminName.trim() || admin.name, authSource: 'Local' });
  };

  if (authenticated) return <>{children}</>;
  const demoUsers = users.filter((user) => user.active && ['Técnico', 'Supervisor', 'Usuario'].includes(user.role));
  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 p-5 text-slate-100">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(37,99,235,.22),transparent_34%),radial-gradient(circle_at_80%_75%,rgba(79,70,229,.15),transparent_35%)]" />
    <div className="absolute right-5 top-5 flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-[10px] text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Demostración local · Sin SSO conectado</div>
    <section className="relative w-full max-w-lg rounded-[2rem] border border-slate-800 bg-slate-900/85 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
      <div className="mb-6 flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-lg shadow-blue-600/20"><Headphones className="h-6 w-6" /></div><div><span className="text-[10px] font-bold uppercase tracking-[.24em] text-blue-400">Mesa de Ayuda TI</span><h1 className="text-xl font-bold text-white">Acceso de demostración</h1></div></div>
      <p className="mb-5 text-xs leading-relaxed text-slate-400">Acceso centralizado a soporte técnico, incidentes, requerimientos y salidas técnicas municipales.</p>
      <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-950/70 p-1"><button onClick={() => setTab('ad')} className={`rounded-lg px-3 py-2 text-xs font-semibold ${tab === 'ad' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>Cuenta institucional</button><button onClick={() => setTab('admin')} className={`rounded-lg px-3 py-2 text-xs font-semibold ${tab === 'admin' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>Administrador</button></div>
      {tab === 'ad' ? <div className="space-y-3"><label className="block"><span className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Correo o usuario municipal</span><div className="relative"><UserRound className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><input value={username} onChange={(event) => setUsername(event.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-200" /></div></label><label className="block"><span className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Clave de prueba (no uses tu contraseña real)</span><div className="relative"><KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" /><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && loginAd()} placeholder="Escribe un texto de prueba" autoComplete="off" className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-200" /></div></label><button onClick={loginAd} className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500">Iniciar sesión →</button><div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-[10px] text-slate-500"><CheckCircle2 className="h-4 w-4 text-emerald-400" /> Active Directory todavía no está conectado.</div><div><span className="mb-2 block text-[9px] font-bold uppercase tracking-wider text-slate-600">Simulación rápida</span><div className="grid grid-cols-3 gap-2">{demoUsers.map((user) => <button key={user.id} onClick={() => enter(user)} className="rounded-xl border border-slate-700 bg-slate-800 px-2 py-2 text-[10px] text-slate-300 hover:border-blue-500/40 hover:text-white">{user.role}</button>)}</div></div></div> : <div className="space-y-3"><div className="flex gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3"><ShieldCheck className="h-5 w-5 text-amber-400" /><div><b className="block text-xs text-amber-300">Administrador local</b><span className="text-[10px] text-slate-500">Acceso independiente de Active Directory.</span></div></div><input value={adminName} onChange={(event) => setAdminName(event.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200" /><button onClick={loginAdmin} className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-500">Ingresar como administrador</button><p className="text-[10px] text-amber-300/70">Modo de demostración: este acceso no solicita contraseña.</p></div>}
      {error && <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-[10px] text-rose-300">{error}</p>}
      <footer className="mt-6 flex justify-between border-t border-slate-800 pt-4 text-[9px] text-slate-600"><span>Mesa de Ayuda TI · Municipio</span><span>v0.53 React</span></footer>
    </section>
  </main>;
};

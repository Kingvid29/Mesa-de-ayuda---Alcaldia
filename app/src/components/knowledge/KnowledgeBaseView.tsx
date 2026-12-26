import React, { useState } from 'react';
import { 
  BookOpen, 
  Search, 
  Tag, 
  CheckCircle2, 
  HelpCircle, 
  ChevronRight, 
  ExternalLink,
  Sparkles,
  Printer,
  KeyRound,
  Mail,
  Wifi,
  Database
} from 'lucide-react';
import { useHelpDesk } from '../../context/HelpDeskContext';
import { KnowledgeArticle } from '../../types';

export const KnowledgeBaseView: React.FC = () => {
  const { articles, setIsNewTicketOpen, saveArticle, currentUser } = useHelpDesk();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedArticleId, setSelectedArticleId] = useState<string>(articles[0]?.id || 'KB-01');
  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState({ title: '', category: 'Hardware', content: '', tags: '' });

  const selectedArticle = articles.find((a) => a.id === selectedArticleId) || articles[0];

  const categories = ['all', ...new Set(articles.map((article) => article.category))];

  const filteredArticles = articles.filter((a) => {
    if (selectedCategory !== 'all' && a.category !== selectedCategory) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.tags || a.keywords || []).some((k) => k.toLowerCase().includes(q)) ||
        a.steps.some((s) => s.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Colaboración': return <Mail className="h-4 w-4 text-sky-400" />;
      case 'Identidad y Accesos': return <KeyRound className="h-4 w-4 text-amber-400" />;
      case 'Hardware': return <Printer className="h-4 w-4 text-emerald-400" />;
      case 'Redes': return <Wifi className="h-4 w-4 text-purple-400" />;
      default: return <Database className="h-4 w-4 text-blue-400" />;
    }
  };

  const saveDraft = () => {
    if (!draft.title.trim() || !draft.content.trim()) return;
    const id = `KB-${String(articles.length + 1).padStart(2, '0')}`;
    const steps = draft.content.split('\n').map((line) => line.trim()).filter(Boolean);
    saveArticle({ id, title: draft.title, category: draft.category, service: 'Soporte General', summary: `Borrador creado por ${currentUser.name}.`, steps, solution: '', tags: draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean), author: currentUser.name, updatedAt: new Date().toISOString().slice(0, 10), views: 0, status: 'Borrador', content: draft.content });
    setSelectedArticleId(id); setDraft({ title: '', category: 'Hardware', content: '', tags: '' }); setIsCreating(false);
  };

  return (
    <div className="space-y-6 p-4 lg:p-8">
      {/* Top Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white lg:text-2xl flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-indigo-400" />
            <span>Servicios & Base de Conocimiento TI</span>
          </h1>
          <p className="text-xs text-slate-400">
            Procedimientos estandarizados y guías técnicas para soporte rápido de casos recurrentes.
          </p>
        </div>
        <button onClick={() => setIsCreating(!isCreating)} className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/20">+ Nuevo borrador</button>
      </div>

      {isCreating && <div className="rounded-2xl border border-indigo-500/20 bg-slate-900/80 p-4"><div className="grid gap-3 sm:grid-cols-2"><input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Título del artículo" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 sm:col-span-2" /><select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"><option>Hardware</option><option>Redes</option><option>Infraestructura</option><option>Colaboración</option><option>Identidad y Accesos</option><option>Software Corporativo</option></select><input value={draft.tags} onChange={(event) => setDraft({ ...draft, tags: event.target.value })} placeholder="Etiquetas separadas por coma" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200" /><textarea value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} rows={5} placeholder="Procedimiento o solución, un paso por línea..." className="rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-slate-200 sm:col-span-2" /></div><div className="mt-3 flex justify-end gap-2"><button onClick={() => setIsCreating(false)} className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300">Cancelar</button><button onClick={saveDraft} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Guardar borrador</button></div></div>}

      {/* Category Pills & Search */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por Outlook, contraseña, Zebra, wifi, ARI, SIGEX..."
            className="w-full rounded-2xl border border-slate-800 bg-slate-900 pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 w-full sm:w-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-slate-900 text-slate-400 border border-slate-800 hover:bg-slate-800'
              }`}
            >
              {cat === 'all' ? 'Todos los Temas' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Split layout: Articles list (5 cols) and Content (7 cols) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left list */}
        <div className="lg:col-span-5 space-y-2.5">
          {filteredArticles.map((art) => {
            const isSelected = selectedArticle.id === art.id;
            return (
              <div
                key={art.id}
                onClick={() => setSelectedArticleId(art.id)}
                className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                  isSelected
                    ? 'border-indigo-500/60 bg-slate-900 shadow-lg shadow-indigo-500/10'
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900/90'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {getCategoryIcon(art.category)}
                    <span className="font-semibold text-xs text-slate-200">{art.title}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">{art.id}</span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {(art.tags || art.keywords || []).map((kw, i) => (
                    <span
                      key={i}
                      className="rounded bg-slate-950 border border-slate-800 px-1.5 py-0.2 text-[10px] text-slate-400"
                    >
                      {kw}
                    </span>
                  ))}
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{art.steps.length} pasos de solución</span>
                  <span>{art.views ?? art.viewsCount ?? 0} consultas técnicas</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Article View */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold mb-1">
              {getCategoryIcon(selectedArticle.category)}
              <span>{selectedArticle.category} • Servicio TI</span>
            </div>
            <h2 className="text-lg font-bold text-white leading-snug">
              {selectedArticle.title}
            </h2>
            <span className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[9px] ${selectedArticle.status === 'Borrador' ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}>{selectedArticle.status || 'Publicado'}</span>
            <div className="text-[11px] text-slate-400 mt-1">
              Código de Procedimiento: <strong className="text-slate-300 font-mono">{selectedArticle.id}</strong> • Última actualización:{' '}
              {selectedArticle.updatedAt}
            </div>
          </div>

          {/* Recommended Validations */}
          <div className="rounded-2xl border border-blue-500/20 bg-blue-950/20 p-4">
            <h4 className="text-xs font-bold text-blue-300 mb-2">
              Validaciones Obligatorias Antes de Escalar o Programar Salida
            </h4>
            <div className="space-y-1.5 text-xs text-slate-300">
              {(selectedArticle.recommendedValidations || selectedArticle.steps.slice(0, 3)).map((val, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                  <span>{val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Step-by-Step Procedure */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Procedimiento Técnico Paso a Paso
            </h4>
            <div className="space-y-3">
              {selectedArticle.steps.map((step, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-800 bg-slate-950 p-4 flex items-start gap-3 text-xs"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-indigo-600/20 font-mono font-bold text-indigo-300 border border-indigo-500/30 shrink-0">
                    {idx + 1}
                  </span>
                  <p className="text-slate-200 leading-relaxed font-sans pt-0.5">
                    {step}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Quick action: Create Ticket based on this procedure */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">
              ¿No se pudo resolver con este procedimiento?
            </span>
            <button
              onClick={() => setIsNewTicketOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500 transition"
            >
              <span>Generar Ticket de Soporte</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            {selectedArticle.status === 'Borrador' && (currentUser.role === 'Supervisor' || currentUser.role === 'Administrador') && <button onClick={() => saveArticle({ ...selectedArticle, status: 'Publicado', updatedAt: new Date().toISOString().slice(0, 10) })} className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">Publicar artículo</button>}
          </div>
        </div>
      </div>
    </div>
  );
};

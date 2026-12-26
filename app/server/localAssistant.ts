// The disconnected assistant reports supplied records, never fabricated examples.
export function localAssistantReply(message: string, context: any = {}): string {
  const data = context && typeof context === 'object' ? context : {};
  const tickets = Array.isArray(data.ticketsSnippet) ? data.ticketsSnippet.filter(Boolean) : [];
  const visits = Array.isArray(data.pendingVisits) ? data.pendingVisits.filter(Boolean) : [];
  const query = message.toLocaleLowerCase('es');
  const prefix = 'Modo local: no hay un modelo de IA configurado. Solo puedo resumir los registros compartidos en esta consulta.\n\n';
  if (/jornada|resumen|reporte|resuelt/.test(query) && data.operationalSummary) {
    const s = data.operationalSummary;
    const count = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? String(value) : 'sin dato';
    return prefix + `Recibidos hoy: ${count(s.received)}. Atendidos del grupo recibido hoy: ${count(s.attended)}. Atención operativa: ${s.completion == null ? 'sin casos evaluables' : count(s.completion) + '%'}.\nSeguimientos abiertos: ${count(s.followUp)}. Soluciones por aprobar: ${count(s.awaitingReview)}. Resoluciones definitivas en el conjunto consultado: ${count(s.definitive)}.\nEl cierre de jornada no cierra definitivamente el ticket ni acredita por sí solo cumplimiento SLA.`;
  }
  if (/salida|visita|mañana/.test(query)) {
    return prefix + (visits.length ? visits.slice(0, 12).map((v: any) => `${v.id}: ${v.location || 'Sede sin indicar'} · ${v.scheduledDate || 'Sin fecha'} ${v.scheduledTime || ''} · ${v.status || 'Sin estado'}`).join('\n') + '\nSe muestran las salidas pendientes recibidas, no una confirmación de disponibilidad.' : 'No recibí salidas pendientes en el contexto.');
  }
  const code = message.match(/(?:TK-)?\d{3,}/i)?.[0].replace(/^TK-/i, '');
  const matches = code ? tickets.filter((t: any) => String(t.id).replace(/^TK-/i, '') === code) : tickets.filter((t: any) => !t.definitive);
  return prefix + (matches.length ? matches.slice(0, 8).map((t: any) => `${t.id}: ${t.subject} · ${t.solutionApproval === 'pending' ? 'Solución pendiente de aprobación' : t.status} · ${t.tech || 'Sin técnico'}`).join('\n') : 'No encontré tickets coincidentes en el contexto recibido.') + '\nPara responder preguntas generales o preparar análisis conversacionales, configura el proveedor de IA. Esta respuesta no modifica expedientes.';
}

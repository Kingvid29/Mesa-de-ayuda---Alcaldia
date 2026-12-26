# Mesa de Ayuda TI · Alcaldía

Aplicación React para gestionar tickets, correo M365, salidas técnicas, aprobaciones, problemas, incidentes masivos, catálogo, conocimiento, reglas automáticas, reportes y auditoría. Mantiene la interfaz oscura del sistema original e integra los flujos funcionales de la mesa de ayuda v0.53.

## Ejecutar localmente

Versión 0.53.0, revisada con Node.js 26.8.1 y pnpm 11.19.0. Es una demostración local, no una instalación multiusuario segura.

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev
```

La aplicación queda disponible en la dirección local que imprime Vite, normalmente `http://127.0.0.1:3000/`. Usa siempre el mismo origen para conservar el mismo almacenamiento del navegador.

Para comprobar la compilación local:

```bash
pnpm lint
pnpm test
pnpm build
pnpm preview
```

## Acceso de demostración

La portada permite iniciar rápidamente como Supervisor, Técnico o Usuario. El selector del perfil permite probar además Mesa de Ayuda y Administrador. La autenticación de dominio, Microsoft Graph y el asistente de IA están preparados como simulaciones locales; las integraciones reales requieren configurar sus credenciales y endpoints en el servidor.

Los datos de demostración y los cambios operativos se conservan en `localStorage`. Para una instalación productiva se recomienda sustituir esa persistencia por una API con base de datos, control de acceso en servidor y conexión real a Active Directory/Microsoft Graph.

## Directorio institucional e inventario

El módulo **Directorio y activos** contiene el corte del 10 de septiembre de 2026: colaboradores y equipos (datos privados excluidos de esta distribución). El formulario de nuevo ticket permite buscar al colaborador por nombre, cédula o correo y seleccionar uno de sus equipos vinculados.

El registro se conserva en `.local-data/registry-2026-09-10.json` y se carga bajo demanda mediante la API local `/api/registry`; no se publica como archivo estático ni se duplica en `localStorage`. La carpeta `.local-data/` está excluida de Git para evitar publicar cédulas, correos, IP, MAC y demás información institucional. Por privacidad, el importador también excluye salario, edad, sexo y fecha de nacimiento.

Para actualizarlo con otro corte:

```bash
node scripts/import-registry.mjs --employees "ruta/empleados.csv" --assets "ruta/equipos.csv" --output .local-data/registry-2026-09-10.json --source-date AAAA-MM-DD
```

La relación empleado-equipo se acepta únicamente cuando coincide la cédula. Los equipos sin cédula o con una cédula ausente del padrón permanecen visibles como registros sin vínculo confirmado. Si se usa otra ubicación privada, define `HELPDESK_REGISTRY_PATH` con la ruta absoluta del JSON antes de iniciar Vite.

## Directorio geográfico de salidas técnicas

El módulo **Salidas técnicas** integra las sedes del archivo operativo del 10 de septiembre de 2026 mediante `.local-data/technical-sites-2026-09-10.json`. Este archivo también se mantiene fuera de Git y se entrega únicamente por la API local `/api/technical-sites`.

La pantalla dispone de dos vistas complementarias:

- **Centro operativo:** conserva visualmente el sistema entregado, con su mapa interactivo, 151 ubicaciones importadas más las sedes base, búsqueda, filtros, tablero, propuestas de correo, asignaciones, alertas administrativas y revisión de calidad.
- **Salidas vinculadas:** usa los tickets y permisos reales de esta aplicación para ejecutar los cambios de estado, registrar una visita no resuelta como seguimiento de siguiente jornada y enviar la solución del técnico a aprobación de Supervisor o Administrador.

Para volver a importar una versión actualizada del sistema visual completo:

```bash
npm run import:technical-operations -- "ruta/salidas-tecnicas.html"
```

El importador valida que el archivo corresponda al módulo esperado, lo guarda en `.local-data/salidas-tecnicas-operativo.html` y añade un puente del mismo origen para abrir el formulario real de ticket o un expediente existente desde la aplicación principal. El servidor lo entrega bajo demanda por `/api/technical-operations`; así el directorio institucional no queda publicado como recurso estático. La opción **Ampliar aquí** expande el mapa dentro de la Mesa de Ayuda y nunca abre una herramienta separada.

Para regenerar el directorio desde otra versión del HTML:

```bash
node scripts/import-technical-sites.mjs --source "ruta/salidas-tecnicas.html" --output .local-data/technical-sites-2026-09-10.json --source-date AAAA-MM-DD
```

Si se guarda en otra ubicación privada, define `HELPDESK_TECHNICAL_SITES_PATH` antes de iniciar Vite.

## Código y pruebas

- `src/lib/`: política de tickets, métricas, almacenamiento, CSV, adjuntos y accesibilidad de ventanas.
- `server/`: API local validada y asistente desconectado sin datos inventados.
- `tests/regression.test.cjs`: pruebas de regresión, incluidos los directorios privados, la integración con tickets y la sincronización visual del mapa.

Para IA real, configura `GEMINI_API_KEY` y `GEMINI_MODEL` en `.env` y reinicia. No uses contraseñas institucionales en el login de demostración. Microsoft Graph sigue siendo simulado; los adjuntos no tienen aún conservación binaria permanente.

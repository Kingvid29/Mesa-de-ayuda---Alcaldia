import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import vm from 'node:vm';

function argument(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function extractArrayLiteral(source, declaration) {
  const declarationIndex = source.indexOf(declaration);
  if (declarationIndex < 0) throw new Error(`No se encontró ${declaration}.`);
  const start = source.indexOf('[', declarationIndex);
  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = '';
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === '[') depth += 1;
    if (character === ']') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  throw new Error(`La lista ${declaration} está incompleta.`);
}

function normalizeLocationName(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/\bCENTRO DE ATENCION\b/g, '').replace(/\bMUNICIPAL\b/g, '')
    .replace(/^CEDI\s+(?:DE\s+)?(?:EL\s+)?/, 'CEDI ')
    .replace(/\bBETHANIA\b/g, 'BETANIA').replace(/\bCRYSTAL\b/g, 'CRISTAL')
    .replace(/[^A-Z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const sourcePath = argument('source');
const outputPath = resolve(argument('output') || '.local-data/technical-sites-2026-09-10.json');
const sourceDate = argument('source-date') || '2026-09-10';
if (!sourcePath) throw new Error('Uso: node scripts/import-technical-sites.mjs --source <salidas-tecnicas.html> [--output <archivo.json>]');

const source = await readFile(resolve(sourcePath), 'utf8');
const defaultsLiteral = extractArrayLiteral(source, 'const defaultSites =');
const importedLiteral = extractArrayLiteral(source, 'const importedMapSites =');
const defaultSites = vm.runInNewContext(`(${defaultsLiteral})`, Object.create(null), { timeout: 1000 });
const importedSites = JSON.parse(importedLiteral);

for (const candidate of importedSites) {
  const candidateKey = normalizeLocationName(candidate.name);
  const existing = defaultSites.find((site) => [site.name, ...(site.aliases || [])]
    .some((value) => normalizeLocationName(value) === candidateKey));
  if (existing) {
    existing.lat = candidate.lat;
    existing.lng = candidate.lng;
    existing.sourceLayer = candidate.sourceLayer;
    existing.source = candidate.source;
    existing.mapName = candidate.name;
    if ((!existing.phone || existing.phone === 'NO') && candidate.phone && candidate.phone !== 'NO') existing.phone = candidate.phone;
  } else {
    defaultSites.push(candidate);
  }
}

const duplicateHatillo = defaultSites.find((site) => site.id === 'mymaps-070');
const sites = defaultSites.filter((site) => site.id !== 'mymaps-070').map((site) => {
  const normalizedIssue = `${site.issue || ''} ${(site.aliases || []).join(' ')}`;
  const normalizedScope = `${site.name || ''} ${site.address || ''}`;
  const next = {
    ...site,
    assignmentType: /biom[eé]tric/i.test(normalizedIssue) ? 'biometric' : (site.assignmentType || 'operational'),
    scope: /hatillo|torre\s*[abc]|estacion[oó]metr/i.test(normalizedScope) ? 'internal' : (site.scope || 'external'),
    staff: Array.isArray(site.staff) ? site.staff : [],
    aliases: Array.isArray(site.aliases) ? site.aliases : [],
    locationHistory: Array.isArray(site.locationHistory) ? site.locationHistory : [],
  };
  if (next.id === 'hatillo') {
    next.lat = 8.970951;
    next.lng = -79.534666;
    next.address = 'Calidonia, entre las avenidas Justo Arosemena y Cuba y las calles 35 y 36 Este';
    next.scope = 'internal';
    next.sourceLayer = duplicateHatillo?.sourceLayer || next.sourceLayer;
  }
  if (next.id === 'mi-pueblito') {
    next.lat = 8.95436;
    next.lng = -79.54649;
    next.address = 'Avenida de los Mártires, corregimiento de Ancón, Ciudad de Panamá';
  }
  return next;
});

const layers = [...new Set(sites.map((site) => site.sourceLayer).filter(Boolean))].sort();
const dataset = {
  version: 1,
  sourceDate,
  generatedAt: `${sourceDate}T00:00:00.000Z`,
  sourceFile: basename(sourcePath),
  stats: {
    sites: sites.length,
    withCoordinates: sites.filter((site) => Number.isFinite(Number(site.lat)) && Number.isFinite(Number(site.lng))).length,
    withContact: sites.filter((site) => site.contact && site.contact !== 'NO' && !/^sin contacto/i.test(site.contact)).length,
    layers: layers.length,
  },
  layers,
  sites,
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(dataset)}\n`, 'utf8');
console.log(JSON.stringify({ output: outputPath, ...dataset.stats }, null, 2));

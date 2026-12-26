import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

function argument(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === delimiter && !quoted) {
      row.push(field);
      field = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      field = '';
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else {
      field += character;
    }
  }

  if (field || row.length) {
    row.push(field);
    if (row.some((value) => value.trim())) rows.push(row);
  }

  if (rows.length === 0) return [];
  const headers = rows[0].map((value) => value.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map((values) => Object.fromEntries(headers.map((header, index) => [header, (values[index] || '').trim()])));
}

function normalizedText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function personName(value) {
  return normalizedText(value)
    .toLocaleLowerCase('es')
    .replace(/(^|[\s'-])([\p{L}])/gu, (_, separator, letter) => `${separator}${letter.toLocaleUpperCase('es')}`);
}

function numeric(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function optional(value) {
  const clean = normalizedText(value);
  return clean || undefined;
}

function stripUndefined(record) {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined && value !== ''));
}

const employeesPath = argument('employees');
const assetsPath = argument('assets');
const outputPath = resolve(argument('output') || '.local-data/registry-2026-09-10.json');
const sourceDate = argument('source-date') || '2026-09-10';

if (!employeesPath || !assetsPath) {
  throw new Error('Uso: node scripts/import-registry.mjs --employees <archivo.csv> --assets <archivo.csv> [--output <archivo.json>]');
}

const [employeesText, assetsText] = await Promise.all([
  readFile(resolve(employeesPath), 'utf8'),
  readFile(resolve(assetsPath), 'utf8'),
]);

const employeeRows = parseDelimited(employeesText, ';');
const assetRows = parseDelimited(assetsText, ',');
const employeeIds = new Set(employeeRows.map((row) => normalizedText(row['Cédula'])).filter(Boolean));
const assetIdsByEmployee = new Map();

const assets = assetRows.map((row) => {
  const employeeId = normalizedText(row['Cédula']);
  const code = normalizedText(row['Código']);
  if (employeeId && employeeIds.has(employeeId)) {
    const current = assetIdsByEmployee.get(employeeId) || [];
    current.push(code);
    assetIdsByEmployee.set(employeeId, current);
  }

  return stripUndefined({
    id: code,
    code,
    type: optional(row['Tipo']),
    status: optional(row['Estado']) || 'Sin estado',
    brand: optional(row['Marca']),
    model: optional(row['Modelo']),
    serialNumber: optional(row['Serie']),
    auditNumber: optional(row['Nº Auditoría']),
    requisitionNumber: optional(row['Nº Requisición']),
    assignedUser: optional(row['Usuario asignado']),
    employeeId: employeeId || undefined,
    jobTitle: optional(row['Cargo']),
    area: optional(row['Área']),
    location: optional(row['Ubicación']),
    institution: optional(row['Institución']),
    cpu: optional(row['CPU']),
    ram: optional(row['RAM']),
    disk: optional(row['Disco']),
    gpu: optional(row['GPU']),
    macAddress: optional(row['MAC']),
    ipAddress: optional(row['IP']),
    hostname: optional(row['Hostname']),
    operatingSystem: optional(row['Sistema Operativo']),
    antivirus: optional(row['Antivirus']),
    lastSeenAt: optional(row['Última vez visto en red']),
    replacementPlan: optional(row['Plan de reemplazo']),
    replacementReason: optional(row['Motivo de reemplazo']),
    notes: optional(row['Notas']),
    acquiredAt: optional(row['Fecha adquisición']),
    warrantyEndsAt: optional(row['Fin de garantía']),
    updatedBy: optional(row['Actualizado por']),
    updatedAt: optional(row['Actualizado en']),
    createdAt: optional(row['Creado en']),
  });
});

const employees = employeeRows.map((row) => {
  const idNumber = normalizedText(row['Cédula']);
  return {
    id: `EMP-${idNumber}`,
    idNumber,
    name: personName(row['Nombre']),
    email: normalizedText(row['Correo institucional']).toLocaleLowerCase('es'),
    organizationalUnit: normalizedText(row['Dirección']),
    assetIds: assetIdsByEmployee.get(idNumber) || [],
    assetSummary: {
      total: numeric(row['Equipos totales']),
      online: numeric(row['Equipos online']),
      recent: numeric(row['Equipos recientes']),
      offline: numeric(row['Equipos offline']),
      untracked: numeric(row['Equipos sin huella']),
    },
    extensionSummary: {
      total: numeric(row['Extensiones totales']),
      available: numeric(row['Extensiones disponibles']),
      unavailable: numeric(row['Extensiones no disponibles']),
    },
  };
});

const linkedAssetCount = assets.filter((asset) => asset.employeeId && employeeIds.has(asset.employeeId)).length;
const unlinkedWithEmployeeId = assets.filter((asset) => asset.employeeId && !employeeIds.has(asset.employeeId)).length;
const unassignedAssetCount = assets.filter((asset) => !asset.employeeId).length;

const dataset = {
  version: 1,
  sourceDate,
  generatedAt: `${sourceDate}T00:00:00.000Z`,
  sources: {
    employees: basename(employeesPath),
    assets: basename(assetsPath),
  },
  privacy: {
    excludedEmployeeFields: ['Sexo', 'Edad', 'Fecha nacimiento', 'Salario mensual'],
    reason: 'El sistema de soporte solo conserva datos necesarios para identificar al colaborador y relacionar sus activos.',
  },
  stats: {
    employees: employees.length,
    employeesWithEmail: employees.filter((employee) => employee.email).length,
    assets: assets.length,
    linkedAssets: linkedAssetCount,
    unlinkedAssetsWithEmployeeId: unlinkedWithEmployeeId,
    unassignedAssets: unassignedAssetCount,
  },
  employees,
  assets,
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(dataset)}\n`, 'utf8');

console.log(JSON.stringify({ output: outputPath, ...dataset.stats }, null, 2));

import { AssetRecord, EmployeeRecord, RegistryDataset } from '../types';

let registryRequest: Promise<RegistryDataset> | null = null;

export function normalizeRegistrySearch(value: string): string {
  return value
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isRegistryDataset(value: unknown): value is RegistryDataset {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<RegistryDataset>;
  return candidate.version === 1 && Array.isArray(candidate.employees) && Array.isArray(candidate.assets);
}

export function loadRegistryDataset(): Promise<RegistryDataset> {
  if (!registryRequest) {
    registryRequest = fetch('/api/registry', { cache: 'no-store', credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`El directorio institucional respondió con código ${response.status}.`);
        const data: unknown = await response.json();
        if (!isRegistryDataset(data)) throw new Error('El archivo del directorio institucional no tiene el formato esperado.');
        return data;
      })
      .catch((error) => {
        registryRequest = null;
        throw error;
      });
  }
  return registryRequest;
}

export function searchEmployees(employees: EmployeeRecord[], query: string, limit = 8): EmployeeRecord[] {
  const normalized = normalizeRegistrySearch(query);
  if (normalized.length < 2) return [];
  return employees
    .filter((employee) => normalizeRegistrySearch(`${employee.name} ${employee.idNumber} ${employee.email} ${employee.organizationalUnit}`).includes(normalized))
    .slice(0, limit);
}

export function searchAssets(assets: AssetRecord[], query: string, limit = 8): AssetRecord[] {
  const normalized = normalizeRegistrySearch(query);
  if (normalized.length < 2) return [];
  return assets
    .filter((asset) => normalizeRegistrySearch([
      asset.code,
      asset.type,
      asset.status,
      asset.brand,
      asset.model,
      asset.serialNumber,
      asset.assignedUser,
      asset.employeeId,
      asset.area,
      asset.location,
      asset.hostname,
      asset.ipAddress,
    ].filter(Boolean).join(' ')).includes(normalized))
    .slice(0, limit);
}

export function findEmployeeByEmail(employees: EmployeeRecord[], email: string): EmployeeRecord | undefined {
  const normalized = normalizeRegistrySearch(email);
  return employees.find((employee) => normalizeRegistrySearch(employee.email) === normalized);
}

export function findEmployeeById(employees: EmployeeRecord[], idNumber: string): EmployeeRecord | undefined {
  const normalized = normalizeRegistrySearch(idNumber);
  return employees.find((employee) => normalizeRegistrySearch(employee.idNumber) === normalized);
}

export function employeeAssets(employee: EmployeeRecord, assets: AssetRecord[]): AssetRecord[] {
  const assetIds = new Set(employee.assetIds);
  return assets.filter((asset) => asset.employeeId === employee.idNumber || assetIds.has(asset.id));
}

export function formatRegistryAsset(asset?: AssetRecord): string {
  if (!asset) return '';
  return [asset.code, [asset.brand, asset.model].filter(Boolean).join(' '), asset.hostname].filter(Boolean).join(' · ');
}

export type RegistryTicketPrefill = {
  employee?: EmployeeRecord;
  asset?: AssetRecord;
};

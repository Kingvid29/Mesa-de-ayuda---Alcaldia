import { ExternalVisit, TechnicalSite, TechnicalSitesDataset, Ticket } from '../types';
import { normalizeRegistrySearch } from './registry';

let technicalSitesRequest: Promise<TechnicalSitesDataset> | null = null;

function isDataset(value: unknown): value is TechnicalSitesDataset {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<TechnicalSitesDataset>;
  return candidate.version === 1 && Array.isArray(candidate.sites) && Array.isArray(candidate.layers);
}

export function loadTechnicalSites(): Promise<TechnicalSitesDataset> {
  if (!technicalSitesRequest) {
    technicalSitesRequest = fetch('/api/technical-sites', { cache: 'no-store', credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`El directorio de sedes respondió con código ${response.status}.`);
        const data: unknown = await response.json();
        if (!isDataset(data)) throw new Error('El directorio de sedes no tiene el formato esperado.');
        return data;
      })
      .catch((error) => {
        technicalSitesRequest = null;
        throw error;
      });
  }
  return technicalSitesRequest;
}

export function normalizeSiteText(value: string): string {
  return normalizeRegistrySearch(value).replace(/[^a-z0-9]+/g, ' ').trim();
}

export function ticketMatchesSite(ticket: Ticket, site: TechnicalSite): boolean {
  if (ticket.locationId && ticket.locationId === site.id) return true;
  const ticketLocation = normalizeSiteText(`${ticket.locationName} ${ticket.address}`);
  return [site.name, site.mapName, ...(site.aliases || [])]
    .filter(Boolean)
    .some((name) => ticketLocation.includes(normalizeSiteText(String(name))));
}

export function visitMatchesSite(visit: ExternalVisit, site: TechnicalSite): boolean {
  if (visit.locationId && visit.locationId === site.id) return true;
  const visitLocation = normalizeSiteText(`${visit.locationName} ${visit.address}`);
  return [site.name, site.mapName, ...(site.aliases || [])]
    .filter(Boolean)
    .some((name) => visitLocation.includes(normalizeSiteText(String(name))));
}

export function geographicDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const radius = 6371000;
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLng / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

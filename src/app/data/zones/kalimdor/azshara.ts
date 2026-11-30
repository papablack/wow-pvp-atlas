import { AzerothZone } from '../../../models/zone.model';

export const azshara: AzerothZone = {
  id: 'azshara',
  name: 'Azshara',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 45,
  maxLevel: 55,
  cx: 44,
  cy: 22,
  radius: 4,
  polygon: '42,19 47,19 47,26 42,26',
  tileBounds: { topLeft: { x: 42, y: 19 }, bottomRight: { x: 46, y: 25 } },
  allianceHubs: ['Talrendis Point'],
  hordeHubs: ['Valormok'],
  neutralHubs: [],
  hotspots: [
    { name: 'Bay of Storms (Azuregos)', description: 'Massive 40v40 raid battles erupt whenever the World Boss Azuregos spawns.', dangerLevel: 'Legendary' }
  ],
  tacticalSummary: 'Shattered autumn cliffs overlooking the Great Sea. Quiet until Azuregos spawns, triggering server-wide guild warfare.'
};
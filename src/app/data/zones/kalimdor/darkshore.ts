import { AzerothZone } from '../../../models/zone.model';

export const darkshore: AzerothZone = {
  id: 'darkshore',
  name: 'Darkshore',
  continent: 'Kalimdor',
  faction: 'alliance',
  defaultFaction: 'alliance',
  minLevel: 10,
  maxLevel: 20,
  cx: 30,
  cy: 20,
  radius: 4,
  polygon: '26,16 33,16 33,24 26,24',
  tileBounds: { topLeft: { x: 26, y: 16 }, bottomRight: { x: 32, y: 23 } },
  allianceHubs: ['Auberdine'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Auberdine Piers', description: 'Major naval transit hub connecting Teldrassil, Menethil Harbor, and Azuremyst.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Long misty coastline controlled by the Sentinels. Horde forces frequently ambush players waiting on the Auberdine docks.'
};
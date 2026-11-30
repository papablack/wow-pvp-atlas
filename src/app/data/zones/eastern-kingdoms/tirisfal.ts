import { AzerothZone } from '../../../models/zone.model';

export const tirisfal: AzerothZone = {
  id: 'tirisfal',
  name: 'Tirisfal Glades & Undercity',
  continent: 'Eastern Kingdoms',
  faction: 'horde',
  defaultFaction: 'horde',
  minLevel: 1,
  maxLevel: 10,
  cx: 40,
  cy: 12,
  radius: 3,
  polygon: '37,9 42,9 42,15 37,15',
  tileBounds: { topLeft: { x: 37, y: 9 }, bottomRight: { x: 41, y: 14 } },
  isCapital: true,
  allianceHubs: [],
  hordeHubs: ['Undercity (Capital)', 'Brill'],
  neutralHubs: [],
  hotspots: [
    { name: 'Tirisfal Zeppelin Towers', description: 'Key Horde transport hub connecting Undercity, Orgrimmar, and Grom\'gol.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Forsaken homeland beneath the ruins of Lordaeron. Safe for Horde; Alliance raiders often attack the Zeppelin towers.'
};
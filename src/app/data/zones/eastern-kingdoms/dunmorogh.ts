import { AzerothZone } from '../../../models/zone.model';

export const dunmorogh: AzerothZone = {
  id: 'dunmorogh',
  name: 'Dun Morogh & Ironforge',
  continent: 'Eastern Kingdoms',
  faction: 'alliance',
  defaultFaction: 'alliance',
  minLevel: 1,
  maxLevel: 10,
  cx: 32,
  cy: 42,
  radius: 4,
  polygon: '29,39 36,39 36,44 29,44',
  tileBounds: { topLeft: { x: 29, y: 39 }, bottomRight: { x: 35, y: 43 } },
  isCapital: true,
  allianceHubs: ['Ironforge (Capital)', 'Kharanos'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Ironforge Gates', description: 'Main Alliance social hub and dueling arena; target of major Horde city raids.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Snowy Dwarven stronghold. Ironforge serves as the de facto capital of the Alliance in Classic Era.'
};
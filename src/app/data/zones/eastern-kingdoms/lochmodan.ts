import { AzerothZone } from '../../../models/zone.model';

export const lochmodan: AzerothZone = {
  id: 'lochmodan',
  name: 'Loch Modan',
  continent: 'Eastern Kingdoms',
  faction: 'alliance',
  defaultFaction: 'alliance',
  minLevel: 10,
  maxLevel: 20,
  cx: 46,
  cy: 26,
  radius: 2,
  polygon: '44,24 48,24 48,27 44,27',
  tileBounds: { topLeft: { x: 44, y: 24 }, bottomRight: { x: 47, y: 26 } },
  allianceHubs: ['Thelsamar'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Badlands Border Pass', description: 'Horde players traveling north from Kargath pass through this valley.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Dwarven lake valley. Safe for Alliance leveling, though Horde raiders pass through on the way to Ironforge.'
};
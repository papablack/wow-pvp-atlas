import { AzerothZone } from '../../../models/zone.model';

export const blastedlands: AzerothZone = {
  id: 'blastedlands',
  name: 'Blasted Lands',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 45,
  maxLevel: 55,
  cx: 42,
  cy: 50,
  radius: 2,
  polygon: '40,48 43,48 43,52 40,52',
  tileBounds: { topLeft: { x: 40, y: 48 }, bottomRight: { x: 42, y: 51 } },
  isHotspotZone: true,
  allianceHubs: ['Nethergarde Keep'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Lord Kazzak & The Dark Portal', description: 'Brutal 40-man guild wars over Lord Kazzak and consumable buff farming.', dangerLevel: 'Legendary' }
  ],
  tacticalSummary: 'Shattered red wastes before the Dark Portal. Lord Kazzak spawns trigger intense raid PvP.'
};
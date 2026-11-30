import { AzerothZone } from '../../../models/zone.model';

export const redridge: AzerothZone = {
  id: 'redridge',
  name: 'Redridge Mountains',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 15,
  maxLevel: 25,
  cx: 38,
  cy: 49,
  radius: 2,
  polygon: '35,48 41,48 41,51 35,51',
  tileBounds: { topLeft: { x: 35, y: 48 }, bottomRight: { x: 40, y: 50 } },
  isHotspotZone: true,
  allianceHubs: ['Lakeshire'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Lakeshire Bridge', description: 'Infamous ganking hotspot where high-level Horde ambush low-level Alliance questing.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Alliance-themed canyon that is technically Contested—making Lakeshire a notorious ambush spot for Horde rogues.'
};
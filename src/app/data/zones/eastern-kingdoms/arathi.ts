import { AzerothZone } from '../../../models/zone.model';

export const arathi: AzerothZone = {
  id: 'arathi',
  name: 'Arathi Highlands',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 30,
  maxLevel: 40,
  cx: 46,
  cy: 22,
  radius: 2,
  polygon: '44,20 48,20 48,24 44,24',
  tileBounds: { topLeft: { x: 44, y: 20 }, bottomRight: { x: 47, y: 23 } },
  isHotspotZone: true,
  allianceHubs: ['Refuge Pointe'],
  hordeHubs: ['Hammerfall'],
  neutralHubs: [],
  hotspots: [
    { name: 'Arathi Basin Portals & Stromgarde', description: 'Mid-level PvP skirmishes between Refuge Pointe and Hammerfall.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Wind-swept highlands where Alliance and Horde outposts sit directly across the plains from one another.'
};
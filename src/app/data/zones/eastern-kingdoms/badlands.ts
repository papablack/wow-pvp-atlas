import { AzerothZone } from '../../../models/zone.model';

export const badlands: AzerothZone = {
  id: 'badlands',
  name: 'Badlands',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 35,
  maxLevel: 45,
  cx: 40,
  cy: 34,
  radius: 2,
  polygon: '38,32 41,32 41,36 38,36',
  tileBounds: { topLeft: { x: 38, y: 32 }, bottomRight: { x: 40, y: 35 } },
  allianceHubs: [],
  hordeHubs: ['Kargath'],
  neutralHubs: [],
  hotspots: [
    { name: 'Kargath & Uldaman', description: 'Primary Horde staging outpost for Blackrock Mountain raids.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Arid canyon housing Kargath—the Horde\'s vital hearthstone base for endgame raiding.'
};
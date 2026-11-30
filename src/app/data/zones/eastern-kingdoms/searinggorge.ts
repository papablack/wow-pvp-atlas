import { AzerothZone } from '../../../models/zone.model';

export const searinggorge: AzerothZone = {
  id: 'searinggorge',
  name: 'Searing Gorge',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 43,
  maxLevel: 50,
  cx: 42,
  cy: 37,
  radius: 2,
  polygon: '41,36 44,36 44,38 41,38',
  tileBounds: { topLeft: { x: 41, y: 36 }, bottomRight: { x: 43, y: 37 } },
  isHotspotZone: true,
  allianceHubs: ['Thorium Point (Neutral)'],
  hordeHubs: ['Thorium Point (Neutral)'],
  neutralHubs: ['Thorium Point'],
  hotspots: [
    { name: 'Blackrock Mountain Northern Entrance', description: 'Deadly funnel into Molten Core, Blackwing Lair, and BRD.', dangerLevel: 'Legendary' }
  ],
  tacticalSummary: 'Scorched ash basin forming the northern gateway to Blackrock Mountain—the bloodiest raid corridor in Azeroth.'
};
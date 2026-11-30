import { AzerothZone } from '../../../models/zone.model';

export const elwynn: AzerothZone = {
  id: 'elwynn',
  name: 'Elwynn Forest & Stormwind',
  continent: 'Eastern Kingdoms',
  faction: 'alliance',
  defaultFaction: 'alliance',
  minLevel: 1,
  maxLevel: 10,
  cx: 38,
  cy: 44,
  radius: 3,
  polygon: '35,42 40,42 40,45 35,45',
  tileBounds: { topLeft: { x: 35, y: 42 }, bottomRight: { x: 39, y: 44 } },
  isCapital: true,
  allianceHubs: ['Stormwind City (Capital)', 'Goldshire'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Goldshire & Stormwind Gates', description: 'Iconic dueling hub and target for daring Horde city raids.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Heart of the Human kingdom. Protected by Alliance territory rules unless players manually flag or engage Horde raiders.'
};
import { AzerothZone } from '../../../models/zone.model';

export const thousandneedles: AzerothZone = {
  id: 'thousandneedles',
  name: 'Thousand Needles',
  continent: 'Kalimdor',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 25,
  maxLevel: 35,
  cx: 38,
  cy: 41,
  radius: 4,
  polygon: '34,38 42,38 42,44 34,44',
  tileBounds: { topLeft: { x: 34, y: 38 }, bottomRight: { x: 41, y: 43 } },
  allianceHubs: [],
  hordeHubs: ['Freewind Post'],
  neutralHubs: ['Mirage Raceway'],
  hotspots: [
    { name: 'The Shimmering Flats', description: 'Open salt-flat racing basin with zero line-of-sight cover.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Canyon spires and the open Shimmering Flats, where players from both factions grind quests side-by-side.'
};
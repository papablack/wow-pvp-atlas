import { AzerothZone } from '../../../models/zone.model';

export const deadwindpass: AzerothZone = {
  id: 'deadwindpass',
  name: 'Deadwind Pass',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 50,
  maxLevel: 60,
  cx: 36,
  cy: 52,
  radius: 2,
  polygon: '34,50 37,50 37,54 34,54',
  tileBounds: { topLeft: { x: 34, y: 50 }, bottomRight: { x: 36, y: 53 } },
  isHotspotZone: true,
  allianceHubs: [],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: "Karazhan Approach", description: 'Raid-staging ground below the tower where rival guilds and wandering groups collide.', dangerLevel: 'Extreme' },
    { name: "Morgan's Plot", description: 'Gloomy graveyard crossroads linking Duskwood and Swamp of Sorrows, favored by ambushers.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Cursed, fog-choked pass between Duskwood and the Swamp of Sorrows. No friendly towns, so every encounter is a gamble.'
};
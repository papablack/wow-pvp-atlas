import { AzerothZone } from '../../../models/zone.model';

export const deadwindpass: AzerothZone = {
  id: 'deadwindpass',
  name: 'Deadwind Pass',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 50,
  maxLevel: 60,
  cx: 37,
  cy: 51,
  radius: 2,
  polygon: '36,50 39,50 39,53 36,53',
  tileBounds: { topLeft: { x: 36, y: 50 }, bottomRight: { x: 38, y: 52 } },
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
import { AzerothZone } from '../../../models/zone.model';

export const burningsteppes: AzerothZone = {
  id: 'burningsteppes',
  name: 'Burning Steppes & Blackrock',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 50,
  maxLevel: 60,
  cx: 43,
  cy: 40,
  radius: 2,
  polygon: '42,38 44,38 44,42 42,42',
  tileBounds: { topLeft: { x: 42, y: 38 }, bottomRight: { x: 43, y: 41 } },
  isHotspotZone: true,
  allianceHubs: ["Morgan's Vigil"],
  hordeHubs: ['Flame Crest'],
  neutralHubs: [],
  hotspots: [
    { name: 'Blackrock Mountain Chains & Orb', description: 'Unmatched 40v40 World PvP carnage on raid nights over World Buffs.', dangerLevel: 'Legendary' }
  ],
  tacticalSummary: 'Volcanic wasteland surrounding Blackrock Mountain. Raid guilds wage massive battles here to wipe enemy World Buffs.'
};
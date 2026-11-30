import { AzerothZone } from '../../../models/zone.model';

export const stranglethorn: AzerothZone = {
  id: 'stranglethorn',
  name: 'Stranglethorn Vale',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 30,
  maxLevel: 45,
  cx: 36,
  cy: 54,
  radius: 6,
  polygon: '30,49 41,49 41,60 30,60',
  tileBounds: { topLeft: { x: 30, y: 49 }, bottomRight: { x: 40, y: 59 } },
  isHotspotZone: true,
  allianceHubs: ['Rebel Camp'],
  hordeHubs: ["Grom'gol Base Camp"],
  neutralHubs: ['Booty Bay (Goblin)'],
  hotspots: [
    { name: "Nesingwary's Expedition", description: 'Nickname "STVietnam" — non-stop ganking and escalating faction wars.', dangerLevel: 'Legendary' },
    { name: 'Gurubashi Arena', description: 'Free-for-all PvP chest event every 3 hours where even same-faction players fight.', dangerLevel: 'Legendary' },
    { name: 'Booty Bay & ZG Island', description: 'Heart of Zandalar World Buff drops and Goblin town rooftop sniping.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'The undisputed capital of World PvP leveling chaos ("STVietnam"). Both factions collide from level 30 all the way to 60.'
};
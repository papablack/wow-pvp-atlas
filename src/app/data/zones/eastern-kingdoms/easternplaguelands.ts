import { AzerothZone } from '../../../models/zone.model';

export const easternplaguelands: AzerothZone = {
  id: 'easternplaguelands',
  name: 'Eastern Plaguelands',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 53,
  maxLevel: 60,
  cx: 53,
  cy: 18,
  radius: 4,
  polygon: '49,15 57,15 57,20 49,20',
  tileBounds: { topLeft: { x: 49, y: 15 }, bottomRight: { x: 56, y: 19 } },
  isHotspotZone: true,
  allianceHubs: ["Light's Hope Chapel (Neutral)"],
  hordeHubs: ["Light's Hope Chapel (Neutral)"],
  neutralHubs: ["Light's Hope Chapel"],
  hotspots: [
    { name: "Light's Hope Chapel & Naxxramas", description: 'Premier level 60 World PvP hub outside Stratholme and Naxxramas.', dangerLevel: 'Legendary' },
    { name: "Tyr's Hand", description: 'Elite Scarlet Crusade gold-farming spot famous for ruthless 1v1 duels.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Scourge-infested endgame frontier. Home to Stratholme, Naxxramas, and non-stop level 60 skirmishes.'
};
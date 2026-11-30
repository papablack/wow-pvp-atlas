import { AzerothZone } from '../../../models/zone.model';

export const riverglades: AzerothZone = {
  id: 'riverglades',
  name: 'Riverglades',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 35,
  maxLevel: 45,
  cx: 42,
  cy: 48,
  radius: 2,
  polygon: '40,47 43,47 43,51 40,51',
  tileBounds: { topLeft: { x: 40, y: 47 }, bottomRight: { x: 42, y: 50 } },
  isHotspotZone: true,
  allianceHubs: ['Farholde Keep'],
  hordeHubs: ["Rog'mar"],
  neutralHubs: ['Powderfuse Port'],
  hotspots: [
    { name: 'Powderfuse Port', description: 'Landing point for the Tanaris ship, where arriving players are easy targets for waiting ambushers.', dangerLevel: 'High' },
    { name: 'Farholde Keep', description: 'Fortified settler city and main quest hub that Horde raiding parties like to harass.', dangerLevel: 'High' },
    { name: "Krol'dok Stronghold", description: 'Outdoor ogre dungeon where groups collide over spawns and entrance camps.', dangerLevel: 'Extreme' }
  ],
  tacticalSummary: 'Lush river valley east of the Burning Steppes and the mid-30s leveling anchor. Both factions arrive by the Redridge fork or the Tanaris ship, so expect frequent open-world skirmishes.'
};
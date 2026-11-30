import { AzerothZone } from '../../../models/zone.model';

export const duskwood: AzerothZone = {
  id: 'duskwood',
  name: 'Duskwood',
  continent: 'Eastern Kingdoms',
  faction: 'contested',
  defaultFaction: 'contested',
  minLevel: 18,
  maxLevel: 30,
  cx: 34,
  cy: 46,
  radius: 3,
  polygon: '32,44 37,44 37,48 32,48',
  tileBounds: { topLeft: { x: 32, y: 44 }, bottomRight: { x: 36, y: 47 } },
  isHotspotZone: true,
  allianceHubs: ['Darkshire'],
  hordeHubs: [],
  neutralHubs: [],
  hotspots: [
    { name: 'Twilight Grove (Emerald Dragon)', description: 'Massive World Boss raid clashes erupt when Nightmare Dragons spawn.', dangerLevel: 'Legendary' },
    { name: 'Darkshire', description: 'Contested town frequently raided by Horde players coming from Stranglethorn.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Haunted forest bordering Stranglethorn Vale. Peaceful until World Bosses spawn in Twilight Grove.'
};
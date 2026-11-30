import { AzerothZone } from '../../../models/zone.model';

export const silverpine: AzerothZone = {
  id: 'silverpine',
  name: 'Silverpine Forest',
  continent: 'Eastern Kingdoms',
  faction: 'horde',
  defaultFaction: 'horde',
  minLevel: 10,
  maxLevel: 20,
  cx: 39,
  cy: 18,
  radius: 3,
  polygon: '36,15 42,15 42,20 36,20',
  tileBounds: { topLeft: { x: 36, y: 15 }, bottomRight: { x: 41, y: 19 } },
  allianceHubs: [],
  hordeHubs: ['The Sepulcher'],
  neutralHubs: [],
  hotspots: [
    { name: 'Shadowfang Keep Entrance', description: 'Alliance groups running SFK frequently skirmish with Horde levelers.', dangerLevel: 'High' }
  ],
  tacticalSummary: 'Dark pine woods controlled by the Forsaken. Alliance players only enter to reach Shadowfang Keep.'
};
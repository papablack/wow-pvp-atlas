import { AzerothZone } from '../models/zone.model';

export const INITIAL_ZONES: AzerothZone[] = [
  // ================= KALIMDOR =================
  {
    id: 'teldrassil',
    name: 'Teldrassil & Darnassus',
    continent: 'Kalimdor',
    faction: 'alliance',
    defaultFaction: 'alliance',
    minLevel: 1,
    maxLevel: 10,
    cx: 168,
    cy: 112,
    radius: 26,
    polygon: '146,104 162,88 184,86 198,98 196,120 182,136 160,138 144,122',
    isCapital: true,
    allianceHubs: ['Darnassus (Capital)', 'Dolanaar', 'Rut\'theran Village'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Rut\'theran Dock', description: 'Chokepoint boat dock to Darkshore; rare Horde raid target.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Night Elf homeland perched atop the World Tree. Deep inside Alliance territory; Horde raiders must swim or sneak onto the boat from Auberdine.'
  },
  {
    id: 'darkshore',
    name: 'Darkshore',
    continent: 'Kalimdor',
    faction: 'alliance',
    defaultFaction: 'alliance',
    minLevel: 10,
    maxLevel: 20,
    cx: 204,
    cy: 212,
    radius: 24,
    polygon: '190,156 212,158 222,196 226,238 220,268 196,266 188,225 186,184',
    allianceHubs: ['Auberdine'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Auberdine Piers', description: 'Major naval transit hub connecting Teldrassil, Menethil Harbor, and Azuremyst.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Long misty coastline controlled by the Sentinels. Horde forces frequently ambush players waiting on the Auberdine docks.'
  },
  {
    id: 'moonglade',
    name: 'Moonglade',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 1,
    maxLevel: 60,
    cx: 268,
    cy: 162,
    radius: 16,
    polygon: '254,148 282,147 286,164 280,178 256,177 251,162',
    allianceHubs: ['Lake Elune\'ara (Druid)'],
    hordeHubs: ['Nighthaven (Neutral/Druid)'],
    neutralHubs: ['Nighthaven'],
    hotspots: [
      { name: 'Barrow Dens & Timbermaw Exit', description: 'High-traffic sanctuary where Omen spawns during Lunar Festival.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Sacred Druidic sanctuary. Guards heavily punish combat inside Nighthaven, though skirmishes occur near the Timbermaw Hold tunnel.'
  },
  {
    id: 'winterspring',
    name: 'Winterspring',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 53,
    maxLevel: 60,
    cx: 320,
    cy: 186,
    radius: 25,
    polygon: '290,148 326,144 354,154 358,188 348,220 314,222 290,206 288,176',
    isHotspotZone: true,
    allianceHubs: ['Starfall Village'],
    hordeHubs: ['Everlook (Goblin)'],
    neutralHubs: ['Everlook'],
    hotspots: [
      { name: 'Everlook', description: 'Neutral Goblin town where roof-camping snipers and close-quarters brawls erupt constantly.', dangerLevel: 'Extreme' },
      { name: 'Frostwhisper Gorge', description: 'Rich Thorium & Black Lotus farming route contested by max-level guilds.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Endgame frozen wasteland. High-stakes World PvP over Black Lotus, Rich Thorium veins, and Timbermaw reputation.'
  },
  {
    id: 'felwood',
    name: 'Felwood',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 48,
    maxLevel: 55,
    cx: 254,
    cy: 224,
    radius: 22,
    polygon: '234,182 280,182 284,216 278,252 272,268 236,268 230,228',
    isHotspotZone: true,
    allianceHubs: ['Talonbranch Glade'],
    hordeHubs: ['Bloodvenom Post'],
    neutralHubs: ['Emerald Sanctuary'],
    hotspots: [
      { name: 'Songflower Serenade Blooms', description: 'World Buff hunters clash fiercely every 25 minutes over cleansed Songflowers.', dangerLevel: 'Legendary' },
      { name: 'Timbermaw Hold Entrance', description: 'Narrow cave entrance choke point.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Corrupted forest and prime World Buff battleground. Raid-geared players patrol Songflower spawns to purge enemy buffs.'
  },
  {
    id: 'ashenvale',
    name: 'Ashenvale',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 18,
    maxLevel: 30,
    cx: 248,
    cy: 300,
    radius: 26,
    polygon: '194,272 246,270 302,272 306,304 298,330 242,332 198,326 192,298',
    isHotspotZone: true,
    allianceHubs: ['Astranaar', 'Maestra\'s Post', 'Forest Song'],
    hordeHubs: ['Splintertree Post', 'Zoram\'gar Outpost'],
    neutralHubs: [],
    hotspots: [
      { name: 'Astranaar', description: 'First major contested town Alliance leveling players encounter; frequent Horde raids.', dangerLevel: 'Extreme' },
      { name: 'Warsong Lumber Camp', description: 'Frontline clash between Night Elf Sentinels and Warsong Outriders.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'The ancient border warzone between Night Elves and the Horde. Expect constant open-world skirmishes along the main road.'
  },
  {
    id: 'azshara',
    name: 'Azshara',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 45,
    maxLevel: 55,
    cx: 336,
    cy: 276,
    radius: 24,
    polygon: '308,226 346,228 374,248 378,278 364,308 338,322 308,318 308,270',
    allianceHubs: ['Talrendis Point'],
    hordeHubs: ['Valormok'],
    neutralHubs: [],
    hotspots: [
      { name: 'Bay of Storms (Azuregos)', description: 'Massive 40v40 raid battles erupt whenever the World Boss Azuregos spawns.', dangerLevel: 'Legendary' }
    ],
    tacticalSummary: 'Shattered autumn cliffs overlooking the Great Sea. Quiet until Azuregos spawns, triggering server-wide guild warfare.'
  },
  {
    id: 'stonetalon',
    name: 'Stonetalon Mountains',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 15,
    maxLevel: 27,
    cx: 184,
    cy: 354,
    radius: 22,
    polygon: '154,316 188,326 212,336 210,372 204,394 166,392 150,372 148,342',
    allianceHubs: ['Stonetalon Peak'],
    hordeHubs: ['Sun Rock Retreat'],
    neutralHubs: [],
    hotspots: [
      { name: 'Charred Vale & Windshear Crag', description: 'Narrow mountain passes funneling both factions into close encounters.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Rugged canyons and goblin logging operations. High verticality makes ambushes from ridges common.'
  },
  {
    id: 'barrens',
    name: 'The Barrens',
    continent: 'Kalimdor',
    faction: 'horde',
    defaultFaction: 'horde',
    minLevel: 10,
    maxLevel: 25,
    cx: 260,
    cy: 406,
    radius: 32,
    polygon: '216,336 266,335 302,336 304,386 300,436 292,482 246,484 222,478 220,418',
    isHotspotZone: true,
    allianceHubs: [],
    hordeHubs: ['The Crossroads', 'Camp Taurajo'],
    neutralHubs: ['Ratchet'],
    hotspots: [
      { name: 'The Crossroads', description: 'Iconic Horde hub; frequent site of massive low-level and max-level PvP brawls.', dangerLevel: 'Extreme' },
      { name: 'Ratchet', description: 'Neutral Goblin port connecting Kalimdor to Booty Bay.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Heartland of the Kalimdor Horde. Alliance players traveling to Razorfen dungeons or Ratchet must stay alert.'
  },
  {
    id: 'durotar',
    name: 'Durotar & Orgrimmar',
    continent: 'Kalimdor',
    faction: 'horde',
    defaultFaction: 'horde',
    minLevel: 1,
    maxLevel: 10,
    cx: 334,
    cy: 376,
    radius: 24,
    polygon: '308,326 346,326 366,348 364,388 352,428 322,432 308,424 308,374',
    isCapital: true,
    allianceHubs: [],
    hordeHubs: ['Orgrimmar (Capital)', 'Razor Hill', 'Sen\'jin Village'],
    neutralHubs: [],
    hotspots: [
      { name: 'Orgrimmar Front Gates', description: 'Famous dueling grounds and destination for Alliance city raids.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Fortified Orcish homeland. Safely Horde-controlled, though Alliance stealth squads occasionally infiltrate the Valley of Wisdom.'
  },
  {
    id: 'mulgore',
    name: 'Mulgore & Thunder Bluff',
    continent: 'Kalimdor',
    faction: 'horde',
    defaultFaction: 'horde',
    minLevel: 1,
    maxLevel: 10,
    cx: 198,
    cy: 442,
    radius: 22,
    polygon: '178,402 216,400 220,432 218,472 204,484 180,478 174,442',
    isCapital: true,
    allianceHubs: [],
    hordeHubs: ['Thunder Bluff (Capital)', 'Bloodhoof Village'],
    neutralHubs: [],
    hotspots: [
      { name: 'Thunder Bluff Elevators', description: 'Deadly knockback/mind-control hazard during capital raids.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Serene Tauren mesas. Deep inside Horde territory with natural cliff defenses.'
  },
  {
    id: 'desolace',
    name: 'Desolace',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 30,
    maxLevel: 40,
    cx: 148,
    cy: 444,
    radius: 22,
    polygon: '124,398 168,396 172,434 170,478 158,494 130,492 120,452',
    allianceHubs: ['Nijel\'s Point'],
    hordeHubs: ['Shadowprey Village'],
    neutralHubs: ['Ethel Rethor'],
    hotspots: [
      { name: 'Maraudon Entrance', description: 'Subterranean cavern skirmishes between dungeon groups.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Bleak centaur-dominated badlands. Scattered quest hubs lead to sudden 1v1 encounters.'
  },
  {
    id: 'dustwallow',
    name: 'Dustwallow Marsh',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 35,
    maxLevel: 45,
    cx: 322,
    cy: 472,
    radius: 22,
    polygon: '296,436 344,436 360,458 354,492 338,512 298,510 292,474',
    isHotspotZone: true,
    allianceHubs: ['Theramore Isle'],
    hordeHubs: ['Brackenwall Village'],
    neutralHubs: ['Mudsprocket'],
    hotspots: [
      { name: 'Onyxia\'s Lair Entrance', description: 'Major 40-man raid entrance; fierce PvP on raid nights over World Buffs.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Murky swamp housing Jaina Proudmoore\'s fortress of Theramore and the entrance to Onyxia\'s Lair.'
  },
  {
    id: 'feralas',
    name: 'Feralas',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 40,
    maxLevel: 50,
    cx: 168,
    cy: 540,
    radius: 25,
    polygon: '124,500 184,498 212,502 214,548 206,584 162,586 130,578 122,540',
    isHotspotZone: true,
    allianceHubs: ['Feathermoon Stronghold'],
    hordeHubs: ['Camp Mojache'],
    neutralHubs: [],
    hotspots: [
      { name: 'Dire Maul Arena & Entrance', description: 'High-traffic endgame dungeon hub and tribute buff farming zone.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Lush ancient rainforest. Dire Maul makes Feralas a constant crossroads for level 60 raiders.'
  },
  {
    id: 'thousandneedles',
    name: 'Thousand Needles',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 25,
    maxLevel: 35,
    cx: 252,
    cy: 522,
    radius: 22,
    polygon: '216,488 288,488 290,526 276,556 226,558 214,528',
    allianceHubs: [],
    hordeHubs: ['Freewind Post'],
    neutralHubs: ['Mirage Raceway'],
    hotspots: [
      { name: 'The Shimmering Flats', description: 'Open salt-flat racing basin with zero line-of-sight cover.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Canyon spires and the open Shimmering Flats, where players from both factions grind quests side-by-side.'
  },
  {
    id: 'tanaris',
    name: 'Tanaris',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 40,
    maxLevel: 50,
    cx: 286,
    cy: 606,
    radius: 25,
    polygon: '246,562 316,560 338,582 334,626 314,654 264,654 246,626',
    isHotspotZone: true,
    allianceHubs: [],
    hordeHubs: [],
    neutralHubs: ['Gadgetzan (Goblin)', 'Steamwheedle Port'],
    hotspots: [
      { name: 'Gadgetzan', description: 'Notorious Goblin desert hub where guard range exploits and PvP chaos thrive.', dangerLevel: 'Extreme' },
      { name: 'Zul\'Farrak Entrance', description: 'Level 44-50 dungeon bottleneck.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Sun-scorched desert anchored by Gadgetzan. One of the most active mid-to-late game World PvP hubs in Azeroth.'
  },
  {
    id: 'ungoro',
    name: 'Un\'Goro Crater',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 48,
    maxLevel: 55,
    cx: 218,
    cy: 616,
    radius: 20,
    polygon: '194,592 232,588 244,606 242,638 222,648 194,638 190,612',
    allianceHubs: [],
    hordeHubs: [],
    neutralHubs: ['Marshal\'s Refuge'],
    hotspots: [
      { name: 'Devilsaur Hunting Grounds', description: 'Fierce guild competition over Devilsaur Leather spawns.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Prehistoric jungle basin with no faction guards. Devilsaur mafia conflicts make it a premier PvP hunting ground.'
  },
  {
    id: 'silithus',
    name: 'Silithus',
    continent: 'Kalimdor',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 55,
    maxLevel: 60,
    cx: 154,
    cy: 626,
    radius: 24,
    polygon: '122,590 166,588 188,604 186,644 166,666 130,664 118,632',
    isHotspotZone: true,
    allianceHubs: ['Cenarion Hold (Neutral)'],
    hordeHubs: ['Cenarion Hold (Neutral)'],
    neutralHubs: ['Cenarion Hold'],
    hotspots: [
      { name: 'Gates of Ahn\'Qiraj & Hive\'Regal', description: 'Endgame warzone for Scarab Lord farming, Twilight texts, and AQ40 raid clashes.', dangerLevel: 'Legendary' }
    ],
    tacticalSummary: 'The ultimate endgame desert warzone. Massive 40v40 battles rage around Cenarion Hold and the Gates of Ahn\'Qiraj.'
  },

  // ================= EASTERN KINGDOMS =================
  {
    id: 'tirisfal',
    name: 'Tirisfal Glades & Undercity',
    continent: 'Eastern Kingdoms',
    faction: 'horde',
    defaultFaction: 'horde',
    minLevel: 1,
    maxLevel: 10,
    cx: 666,
    cy: 146,
    radius: 24,
    polygon: '634,124 674,118 702,126 704,154 688,172 646,172 630,152',
    isCapital: true,
    allianceHubs: [],
    hordeHubs: ['Undercity (Capital)', 'Brill'],
    neutralHubs: [],
    hotspots: [
      { name: 'Tirisfal Zeppelin Towers', description: 'Key Horde transport hub connecting Undercity, Orgrimmar, and Grom\'gol.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Forsaken homeland beneath the ruins of Lordaeron. Safe for Horde; Alliance raiders often attack the Zeppelin towers.'
  },
  {
    id: 'westernplaguelands',
    name: 'Western Plaguelands',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 51,
    maxLevel: 58,
    cx: 736,
    cy: 156,
    radius: 22,
    polygon: '706,124 746,120 768,132 768,174 752,192 712,190 704,156',
    isHotspotZone: true,
    allianceHubs: ['Chillwind Camp'],
    hordeHubs: ['The Bulwark'],
    neutralHubs: ['Caer Darrow (Scholomance)'],
    hotspots: [
      { name: 'Scholomance & Chillwind Camp', description: 'High-level dungeon runners and Argent Dawn grinders clash constantly.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Blighted farmland separating Tirisfal from the Eastern Plaguelands. Heavy endgame traffic.'
  },
  {
    id: 'easternplaguelands',
    name: 'Eastern Plaguelands',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 53,
    maxLevel: 60,
    cx: 816,
    cy: 156,
    radius: 25,
    polygon: '772,120 824,116 858,128 862,166 848,194 794,196 772,180',
    isHotspotZone: true,
    allianceHubs: ['Light\'s Hope Chapel (Neutral)'],
    hordeHubs: ['Light\'s Hope Chapel (Neutral)'],
    neutralHubs: ['Light\'s Hope Chapel'],
    hotspots: [
      { name: 'Light\'s Hope Chapel & Naxxramas', description: 'Premier level 60 World PvP hub outside Stratholme and Naxxramas.', dangerLevel: 'Legendary' },
      { name: 'Tyr\'s Hand', description: 'Elite Scarlet Crusade gold-farming spot famous for ruthless 1v1 duels.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Scourge-infested endgame frontier. Home to Stratholme, Naxxramas, and non-stop level 60 skirmishes.'
  },
  {
    id: 'silverpine',
    name: 'Silverpine Forest',
    continent: 'Eastern Kingdoms',
    faction: 'horde',
    defaultFaction: 'horde',
    minLevel: 10,
    maxLevel: 20,
    cx: 654,
    cy: 214,
    radius: 22,
    polygon: '632,176 668,174 684,194 682,236 668,256 638,254 626,216',
    allianceHubs: [],
    hordeHubs: ['The Sepulcher'],
    neutralHubs: [],
    hotspots: [
      { name: 'Shadowfang Keep Entrance', description: 'Alliance groups running SFK frequently skirmish with Horde levelers.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Dark pine woods controlled by the Forsaken. Alliance players only enter to reach Shadowfang Keep.'
  },
  {
    id: 'hillsbrad',
    name: 'Hillsbrad Foothills',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 20,
    maxLevel: 30,
    cx: 716,
    cy: 236,
    radius: 22,
    polygon: '686,208 726,204 750,216 748,254 732,268 692,266 684,238',
    isHotspotZone: true,
    allianceHubs: ['Southshore'],
    hordeHubs: ['Tarren Mill'],
    neutralHubs: [],
    hotspots: [
      { name: 'Tarren Mill vs. Southshore', description: 'The most legendary World PvP battleground in WoW history. Endless tug-of-war raids.', dangerLevel: 'Legendary' }
    ],
    tacticalSummary: 'Birthplace of World PvP. The open fields between Tarren Mill and Southshore host iconic 100-player faction wars.'
  },
  {
    id: 'alterac',
    name: 'Alterac Mountains',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 30,
    maxLevel: 40,
    cx: 734,
    cy: 196,
    radius: 16,
    polygon: '712,186 742,184 760,192 756,206 726,208 712,200',
    allianceHubs: ['Alterac Valley Portal (Alliance)'],
    hordeHubs: ['Alterac Valley Portal (Horde)'],
    neutralHubs: [],
    hotspots: [
      { name: 'Alterac Valley Cavern Entrances', description: 'Players queuing or fighting outside the AV battleground portals.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Snow-capped ruins housing the battleground portals for Alterac Valley.'
  },
  {
    id: 'hinterlands',
    name: 'The Hinterlands',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 40,
    maxLevel: 50,
    cx: 816,
    cy: 226,
    radius: 22,
    polygon: '772,198 826,196 858,212 856,244 834,256 782,254 772,228',
    allianceHubs: ['Aerie Peak'],
    hordeHubs: ['Revantusk Village'],
    neutralHubs: [],
    hotspots: [
      { name: 'Seradane (Emerald Dragon)', description: 'World Boss Emeriss/Lethon/Ysondre/Taerar spawn site.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Wildhammer Dwarf and Revantusk Troll territory. Quiet until a Nightmare Dragon spawns at Seradane.'
  },
  {
    id: 'arathi',
    name: 'Arathi Highlands',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 30,
    maxLevel: 40,
    cx: 792,
    cy: 278,
    radius: 22,
    polygon: '752,258 804,256 838,268 834,294 804,302 758,300 750,280',
    isHotspotZone: true,
    allianceHubs: ['Refuge Pointe'],
    hordeHubs: ['Hammerfall'],
    neutralHubs: [],
    hotspots: [
      { name: 'Arathi Basin Portals & Stromgarde', description: 'Mid-level PvP skirmishes between Refuge Pointe and Hammerfall.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Wind-swept highlands where Alliance and Horde outposts sit directly across the plains from one another.'
  },
  {
    id: 'wetlands',
    name: 'Wetlands',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 20,
    maxLevel: 30,
    cx: 768,
    cy: 334,
    radius: 22,
    polygon: '726,308 778,304 816,320 812,350 784,362 734,360 722,334',
    allianceHubs: ['Menethil Harbor'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Menethil Harbor Docks', description: 'Critical Alliance boat hub to Theramore and Auberdine; prime Horde ambush spot.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Despite being contested, Menethil Harbor is an Alliance naval lifeline frequently targeted by Horde rogues and raid groups.'
  },
  {
    id: 'dunmorogh',
    name: 'Dun Morogh & Ironforge',
    continent: 'Eastern Kingdoms',
    faction: 'alliance',
    defaultFaction: 'alliance',
    minLevel: 1,
    maxLevel: 10,
    cx: 724,
    cy: 394,
    radius: 24,
    polygon: '686,368 734,364 766,378 764,412 738,426 692,424 682,396',
    isCapital: true,
    allianceHubs: ['Ironforge (Capital)', 'Kharanos'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Ironforge Gates', description: 'Main Alliance social hub and dueling arena; target of major Horde city raids.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Snowy Dwarven stronghold. Ironforge serves as the de facto capital of the Alliance in Classic Era.'
  },
  {
    id: 'lochmodan',
    name: 'Loch Modan',
    continent: 'Eastern Kingdoms',
    faction: 'alliance',
    defaultFaction: 'alliance',
    minLevel: 10,
    maxLevel: 20,
    cx: 798,
    cy: 394,
    radius: 20,
    polygon: '768,368 812,364 832,382 828,414 802,424 770,420 766,394',
    allianceHubs: ['Thelsamar'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Badlands Border Pass', description: 'Horde players traveling north from Kargath pass through this valley.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Dwarven lake valley. Safe for Alliance leveling, though Horde raiders pass through on the way to Ironforge.'
  },
  {
    id: 'searinggorge',
    name: 'Searing Gorge',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 43,
    maxLevel: 50,
    cx: 744,
    cy: 448,
    radius: 18,
    polygon: '718,430 752,428 772,440 770,460 744,468 718,462',
    isHotspotZone: true,
    allianceHubs: ['Thorium Point (Neutral)'],
    hordeHubs: ['Thorium Point (Neutral)'],
    neutralHubs: ['Thorium Point'],
    hotspots: [
      { name: 'Blackrock Mountain Northern Entrance', description: 'Deadly funnel into Molten Core, Blackwing Lair, and BRD.', dangerLevel: 'Legendary' }
    ],
    tacticalSummary: 'Scorched ash basin forming the northern gateway to Blackrock Mountain—the bloodiest raid corridor in Azeroth.'
  },
  {
    id: 'badlands',
    name: 'Badlands',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 35,
    maxLevel: 45,
    cx: 806,
    cy: 448,
    radius: 20,
    polygon: '776,430 822,428 842,442 836,464 802,468 776,462',
    allianceHubs: [],
    hordeHubs: ['Kargath'],
    neutralHubs: [],
    hotspots: [
      { name: 'Kargath & Uldaman', description: 'Primary Horde staging outpost for Blackrock Mountain raids.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Arid canyon housing Kargath—the Horde\'s vital hearthstone base for endgame raiding.'
  },
  {
    id: 'burningsteppes',
    name: 'Burning Steppes & Blackrock',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 50,
    maxLevel: 60,
    cx: 758,
    cy: 492,
    radius: 22,
    polygon: '720,472 772,470 798,482 794,506 764,515 722,512',
    isHotspotZone: true,
    allianceHubs: ['Morgan\'s Vigil'],
    hordeHubs: ['Flame Crest'],
    neutralHubs: [],
    hotspots: [
      { name: 'Blackrock Mountain Chains & Orb', description: 'Unmatched 40v40 World PvP carnage on raid nights over World Buffs.', dangerLevel: 'Legendary' }
    ],
    tacticalSummary: 'Volcanic wasteland surrounding Blackrock Mountain. Raid guilds wage massive battles here to wipe enemy World Buffs.'
  },
  {
    id: 'elwynn',
    name: 'Elwynn Forest & Stormwind',
    continent: 'Eastern Kingdoms',
    faction: 'alliance',
    defaultFaction: 'alliance',
    minLevel: 1,
    maxLevel: 10,
    cx: 682,
    cy: 514,
    radius: 24,
    polygon: '646,488 692,484 718,498 716,532 692,545 650,544 644,516',
    isCapital: true,
    allianceHubs: ['Stormwind City (Capital)', 'Goldshire'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Goldshire & Stormwind Gates', description: 'Iconic dueling hub and target for daring Horde city raids.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Heart of the Human kingdom. Protected by Alliance territory rules unless players manually flag or engage Horde raiders.'
  },
  {
    id: 'redridge',
    name: 'Redridge Mountains',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 15,
    maxLevel: 25,
    cx: 758,
    cy: 536,
    radius: 19,
    polygon: '722,520 768,518 796,530 792,548 758,555 722,550',
    isHotspotZone: true,
    allianceHubs: ['Lakeshire'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Lakeshire Bridge', description: 'Infamous ganking hotspot where high-level Horde ambush low-level Alliance questing.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'Alliance-themed canyon that is technically Contested—making Lakeshire a notorious ambush spot for Horde rogues.'
  },
  {
    id: 'westfall',
    name: 'Westfall',
    continent: 'Eastern Kingdoms',
    faction: 'alliance',
    defaultFaction: 'alliance',
    minLevel: 10,
    maxLevel: 20,
    cx: 652,
    cy: 576,
    radius: 20,
    polygon: '626,550 666,548 682,566 680,596 656,605 626,598 622,574',
    allianceHubs: ['Sentinel Hill'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Moonbrook (Deadmines)', description: 'Safe Alliance zone, though Horde groups occasionally run Deadmines.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Golden farmlands patrolled by the People\'s Militia. Safe territory for Alliance adventurers.'
  },
  {
    id: 'duskwood',
    name: 'Duskwood',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 18,
    maxLevel: 30,
    cx: 720,
    cy: 582,
    radius: 21,
    polygon: '686,556 734,554 756,568 754,598 728,610 688,608 684,582',
    isHotspotZone: true,
    allianceHubs: ['Darkshire'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Twilight Grove (Emerald Dragon)', description: 'Massive World Boss raid clashes erupt when Nightmare Dragons spawn.', dangerLevel: 'Legendary' },
      { name: 'Darkshire', description: 'Contested town frequently raided by Horde players coming from Stranglethorn.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Haunted forest bordering Stranglethorn Vale. Peaceful until World Bosses spawn in Twilight Grove.'
  },
  {
    id: 'swampofsorrows',
    name: 'Swamp of Sorrows',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 35,
    maxLevel: 45,
    cx: 796,
    cy: 580,
    radius: 19,
    polygon: '758,560 808,558 838,572 834,594 802,602 758,598',
    allianceHubs: [],
    hordeHubs: ['Stonard'],
    neutralHubs: [],
    hotspots: [
      { name: 'Sunken Temple Entrance', description: 'Dungeon group skirmishes in the central lake.', dangerLevel: 'High' }
    ],
    tacticalSummary: 'Misty marsh housing the Horde fortress of Stonard and the Sunken Temple.'
  },
  {
    id: 'blastedlands',
    name: 'Blasted Lands',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 45,
    maxLevel: 55,
    cx: 798,
    cy: 630,
    radius: 20,
    polygon: '762,606 812,604 838,620 834,646 804,655 762,650',
    isHotspotZone: true,
    allianceHubs: ['Nethergarde Keep'],
    hordeHubs: [],
    neutralHubs: [],
    hotspots: [
      { name: 'Lord Kazzak & The Dark Portal', description: 'Brutal 40-man guild wars over Lord Kazzak and consumable buff farming.', dangerLevel: 'Legendary' }
    ],
    tacticalSummary: 'Shattered red wastes before the Dark Portal. Lord Kazzak spawns trigger intense raid PvP.'
  },
  {
    id: 'stranglethorn',
    name: 'Stranglethorn Vale',
    continent: 'Eastern Kingdoms',
    faction: 'contested',
    defaultFaction: 'contested',
    minLevel: 30,
    maxLevel: 45,
    cx: 706,
    cy: 674,
    radius: 28,
    polygon: '656,614 714,612 754,626 752,672 742,718 712,742 674,738 662,698 656,652',
    isHotspotZone: true,
    allianceHubs: ['Rebel Camp'],
    hordeHubs: ['Grom\'gol Base Camp'],
    neutralHubs: ['Booty Bay (Goblin)'],
    hotspots: [
      { name: 'Nesingwary\'s Expedition', description: 'Nickname "STVietnam" — non-stop ganking and escalating faction wars.', dangerLevel: 'Legendary' },
      { name: 'Gurubashi Arena', description: 'Free-for-all PvP chest event every 3 hours where even same-faction players fight.', dangerLevel: 'Legendary' },
      { name: 'Booty Bay & ZG Island', description: 'Heart of Zandalar World Buff drops and Goblin town rooftop sniping.', dangerLevel: 'Extreme' }
    ],
    tacticalSummary: 'The undisputed capital of World PvP leveling chaos ("STVietnam"). Both factions collide from level 30 all the way to 60.'
  }
];
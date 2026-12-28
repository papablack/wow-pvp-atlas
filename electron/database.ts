import 'reflect-metadata';
import { DataSource, Repository, EntitySchema } from 'typeorm';

export const PvPEventEntitySchema = new EntitySchema({
  name: 'PvPEventEntity',
  tableName: 'pvp_events',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    type: { type: 'varchar', length: 10 },
    timestamp: { type: 'datetime', createDate: true },
    zoneId: { type: 'varchar', length: 100 },
    zoneName: { type: 'varchar', length: 200 },
    continent: { type: 'varchar', length: 50 },
    subZone: { type: 'varchar', length: 200, nullable: true },
    victimName: { type: 'varchar', length: 100 },
    victimClass: { type: 'varchar', length: 50 },
    victimLevel: { type: 'int' },
    victimFaction: { type: 'varchar', length: 20 },
    victimRealm: { type: 'varchar', length: 100, nullable: true },
    victimGuild: { type: 'varchar', length: 200, nullable: true },
    opponentName: { type: 'varchar', length: 100 },
    opponentClass: { type: 'varchar', length: 50 },
    opponentLevel: { type: 'int' },
    opponentFaction: { type: 'varchar', length: 20 },
    opponentRealm: { type: 'varchar', length: 100, nullable: true },
    opponentGuild: { type: 'varchar', length: 200, nullable: true },
    deathCoordX: { type: 'float', nullable: true },
    deathCoordY: { type: 'float', nullable: true },
    deathRawX: { type: 'float', nullable: true },
    deathRawY: { type: 'float', nullable: true },
    positionMapId: { type: 'int', nullable: true },
    positionRawX: { type: 'float', nullable: true },
    positionRawY: { type: 'float', nullable: true },
    positionContinentKey: { type: 'varchar', length: 20, nullable: true },
    positionContinentX: { type: 'float', nullable: true },
    positionContinentY: { type: 'float', nullable: true },
    honorGained: { type: 'int', nullable: true },
    isHonorableKill: { type: 'boolean', default: true },
    isDishonorableKill: { type: 'boolean', default: false },
    isGroupKill: { type: 'boolean', default: false },
    groupMembers: { type: 'simple-json', nullable: true },
    source: { type: 'varchar', length: 50, default: 'manual' },
    confidence: { type: 'int', default: 0 },
    createdAt: { type: 'datetime', createDate: true },
    updatedAt: { type: 'datetime', updateDate: true },
  },
  indices: [
    { name: 'IDX_ZONE_ID', columns: ['zoneId'] },
    { name: 'IDX_TYPE', columns: ['type'] },
    { name: 'IDX_TIMESTAMP', columns: ['timestamp'] },
    { name: 'IDX_VICTIM_NAME', columns: ['victimName'] },
    { name: 'IDX_OPPONENT_NAME', columns: ['opponentName'] },
  ],
});

export const AppSettingEntitySchema = new EntitySchema({
  name: 'AppSettingEntity',
  tableName: 'app_settings',
  columns: {
    key: { type: 'varchar', length: 100, primary: true },
    value: { type: 'text' },
  },
});

export type PvPEventEntity = {
  id: string;
  type: 'kill' | 'death';
  timestamp: Date;
  zoneId: string;
  zoneName: string;
  continent: string;
  subZone: string | null;
  victimName: string;
  victimClass: string;
  victimLevel: number;
  victimFaction: string;
  victimRealm: string | null;
  victimGuild: string | null;
  opponentName: string;
  opponentClass: string;
  opponentLevel: number;
  opponentFaction: string;
  opponentRealm: string | null;
  opponentGuild: string | null;
  deathCoordX: number | null;
  deathCoordY: number | null;
  deathRawX: number | null;
  deathRawY: number | null;
  positionMapId: number | null;
  positionRawX: number | null;
  positionRawY: number | null;
  positionContinentKey: 'kalimdor' | 'azeroth' | null;
  positionContinentX: number | null;
  positionContinentY: number | null;
  honorGained: number | null;
  isHonorableKill: boolean;
  isDishonorableKill: boolean;
  isGroupKill: boolean;
  groupMembers: any;
  source: string;
  confidence: number;
  createdAt: Date;
  updatedAt: Date;
};


// Database state (main process)
export let dataSource: DataSource | null = null;
export let databaseInitPromise: Promise<void> | null = null;
export type AppSettingEntity = {
  key: string;
  value: string;
};

export let eventRepository: Repository<PvPEventEntity> | null = null;
export let appSettingRepository: Repository<AppSettingEntity> | null = null;

export function toPvPEventEntity(event: any): any {
  const victim = event.victim ?? {};
  const opponent = event.opponent ?? {};
  return {
    ...event,
    timestamp: event.timestamp instanceof Date ? event.timestamp : new Date(event.timestamp ?? Date.now()),
    victimName: event.victimName ?? victim.name,
    victimClass: event.victimClass ?? victim.class,
    victimLevel: event.victimLevel ?? victim.level,
    victimFaction: event.victimFaction ?? victim.faction,
    victimRealm: event.victimRealm ?? victim.realm,
    victimGuild: event.victimGuild ?? victim.guild,
    opponentName: event.opponentName ?? opponent.name,
    opponentClass: event.opponentClass ?? opponent.class,
    opponentLevel: event.opponentLevel ?? opponent.level,
    opponentFaction: event.opponentFaction ?? opponent.faction,
    opponentRealm: event.opponentRealm ?? opponent.realm,
    opponentGuild: event.opponentGuild ?? opponent.guild,
  };
}

export async function initializeDatabase(): Promise<void> {
  if (dataSource?.isInitialized) return;

  if (!databaseInitPromise) {
    databaseInitPromise = (async () => {
      const { app } = await import('electron');
      const { join } = await import('node:path');
      const userDataPath = app.getPath('userData');
      const dbPath = join(userDataPath, 'pvp-events.db');
      const source = new DataSource({
        type: 'better-sqlite3',
        database: dbPath,
        entities: [PvPEventEntitySchema, AppSettingEntitySchema],
        synchronize: true,
        logging: false,
      });

      await source.initialize();
      dataSource = source;
      eventRepository = source.getRepository(PvPEventEntitySchema) as Repository<PvPEventEntity>;
      appSettingRepository = source.getRepository(AppSettingEntitySchema) as Repository<AppSettingEntity>;
      console.log('Database initialized at:', dbPath);
    })().catch(error => {
      databaseInitPromise = null;
      throw error;
    });
  }

  await databaseInitPromise;
}
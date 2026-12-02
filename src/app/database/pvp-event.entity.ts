import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum PvPEventType {
  KILL = 'kill',
  DEATH = 'death',
}

export enum PlayerClass {
  WARRIOR = 'Warrior',
  PALADIN = 'Paladin',
  HUNTER = 'Hunter',
  ROGUE = 'Rogue',
  PRIEST = 'Priest',
  SHAMAN = 'Shaman',
  MAGE = 'Mage',
  WARLOCK = 'Warlock',
  DRUID = 'Druid',
  DEATH_KNIGHT = 'Death Knight',
  MONK = 'Monk',
  DEMON_HUNTER = 'Demon Hunter',
  UNKNOWN = 'Unknown',
}

export enum FactionType {
  ALLIANCE = 'alliance',
  HORDE = 'horde',
  CONTESTED = 'contested',
}

export enum ContinentType {
  KALIMDOR = 'Kalimdor',
  EASTERN_KINGDOMS = 'Eastern Kingdoms',
}

@Entity('pvp_events')
@Index(['zoneId'])
@Index(['type'])
@Index(['timestamp'])
@Index(['victimName'])
@Index(['opponentName'])
export class PvPEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: PvPEventType })
  type: PvPEventType;

  @CreateDateColumn({ type: 'datetime' })
  timestamp: Date;

  @Column({ length: 100 })
  zoneId: string;

  @Column({ length: 200 })
  zoneName: string;

  @Column({ length: 50 })
  continent: ContinentType;

  @Column({ length: 200, nullable: true })
  subZone: string;

  // Victim info (the tracked player for deaths, target for kills)
  @Column({ length: 100 })
  victimName: string;

  @Column({ length: 50 })
  victimClass: string;

  @Column({ type: 'int' })
  victimLevel: number;

  @Column({ length: 20 })
  victimFaction: string;

  @Column({ length: 100, nullable: true })
  victimRealm: string;

  @Column({ length: 200, nullable: true })
  victimGuild: string;

  // Opponent info (killer for deaths, victim for kills)
  @Column({ length: 100 })
  opponentName: string;

  @Column({ length: 50 })
  opponentClass: string;

  @Column({ type: 'int' })
  opponentLevel: number;

  @Column({ length: 20 })
  opponentFaction: string;

  @Column({ length: 100, nullable: true })
  opponentRealm: string;

  @Column({ length: 200, nullable: true })
  opponentGuild: string;

  // Death coordinates (where the death occurred)
  @Column({ type: 'float', nullable: true })
  deathCoordX: number;

  @Column({ type: 'float', nullable: true })
  deathCoordY: number;

  @Column({ type: 'float', nullable: true })
  deathRawX: number;

  @Column({ type: 'float', nullable: true })
  deathRawY: number;

  @Column({ type: 'int', nullable: true })
  positionMapId: number;

  @Column({ type: 'float', nullable: true })
  positionRawX: number;

  @Column({ type: 'float', nullable: true })
  positionRawY: number;

  @Column({ length: 20, nullable: true })
  positionContinentKey: string;

  @Column({ type: 'float', nullable: true })
  positionContinentX: number;

  @Column({ type: 'float', nullable: true })
  positionContinentY: number;

  @Column({ type: 'int', nullable: true })
  honorGained: number;

  @Column({ default: true })
  isHonorableKill: boolean;

  @Column({ default: false })
  isDishonorableKill: boolean;

  @Column({ default: false })
  isGroupKill: boolean;

  @Column({ type: 'simple-json', nullable: true })
  groupMembers: any;

  @Column({ length: 50, default: 'manual' })
  source: string;

  @Column({ type: 'int', default: 0 })
  confidence: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
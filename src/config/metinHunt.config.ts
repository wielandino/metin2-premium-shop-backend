export type MetinType   = 'feuer' | 'eis' | 'donner';
export type ResistType  = 'fire' | 'ice' | 'lightning' | 'dark' | 'poison' | 'wind' | 'earth' | 'holy' | 'water';
export type LootType    = 'tickets' | 'coins' | 'dr';

export interface LootEntry {
  type:   LootType;
  amount: number;
  weight: number;
  label:  string;
}

export interface CombatRound {
  round:        number;
  playerHp:     number;
  metinHp:      number;
  metinDamage:  number;
  playerDamage: number;
  playerCrit:   boolean;
  metinCrit:    boolean;
  element:      string;
}

export interface MetinConfig {
  name:              string;
  maxHp:             number;
  baseAtk:           number;
  elements:          Partial<Record<ResistType, number>>;
  baseSuccessChance: number;
  resistMultiplier:  number;
}

export const MAX_HUNTS_PER_DAY     = 3;
export const EXTRA_HUNT_COSTS      = [30, 55, 85, 120];
export const EXTRA_HUNT_CAP        = 120;
export const DAILY_ADDERS          = 4;
export const DAILY_SWITCHERS       = 5;
export const BONUS_ADD_FAIL_CHANCE = 0.50;
export const ADDERS_PER_SWITCHER   = 2;
export const RESIST_MIN            = 8;
export const RESIST_MAX            = 20;
export const PLAYER_MAX_HP         = 350;
export const PLAYER_ATK            = 50;
export const COMBAT_ROUNDS         = 7;
export const HUNT_JACKPOT_FREE     = 2;
export const HUNT_JACKPOT_PAID     = 8;

export const VALID_METIN_TYPES: MetinType[] = ['feuer', 'eis', 'donner'];

export const VALID_RESIST_TYPES: ResistType[] = [
  'fire', 'ice', 'lightning', 'dark', 'poison',
  'wind', 'earth', 'holy', 'water', 'wind', 'earth', 'holy',
];

export const METIN_CONFIGS: Record<MetinType, MetinConfig> = {
  feuer: {
    name: 'Feuer-Metin',
    maxHp: 320,
    baseAtk: 36,
    elements: { fire: 0.70, poison: 0.30 },
    baseSuccessChance: 25,
    resistMultiplier: 2.2,
  },
  eis: {
    name: 'Eis-Metin',
    maxHp: 480,
    baseAtk: 46,
    elements: { ice: 0.60, dark: 0.40 },
    baseSuccessChance: 15,
    resistMultiplier: 3.0,
  },
  donner: {
    name: 'Donner-Metin',
    maxHp: 700,
    baseAtk: 62,
    elements: { lightning: 0.50, dark: 0.30, fire: 0.20 },
    baseSuccessChance: 5,
    resistMultiplier: 4.5,
  },
};

export const WIN_LOOT_TABLES: Record<MetinType, LootEntry[]> = {
  feuer: [
    { type: 'tickets', amount: 1,  weight: 30, label: '1 Tombola-Ticket' },
    { type: 'tickets', amount: 2,  weight: 30, label: '2 Tombola-Tickets' },
    { type: 'coins',   amount: 15, weight: 20, label: '15 Yabbie-Münzen' },
    { type: 'dr',      amount: 8,  weight: 15, label: '8 DR' },
    { type: 'tickets', amount: 3,  weight: 5,  label: '3 Tombola-Tickets' },
  ],
  eis: [
    { type: 'tickets', amount: 2,  weight: 25, label: '2 Tombola-Tickets' },
    { type: 'tickets', amount: 3,  weight: 30, label: '3 Tombola-Tickets' },
    { type: 'coins',   amount: 25, weight: 20, label: '25 Yabbie-Münzen' },
    { type: 'dr',      amount: 12, weight: 15, label: '12 DR' },
    { type: 'tickets', amount: 4,  weight: 10, label: '4 Tombola-Tickets' },
  ],
  donner: [
    { type: 'tickets', amount: 3,  weight: 20, label: '3 Tombola-Tickets' },
    { type: 'tickets', amount: 4,  weight: 25, label: '4 Tombola-Tickets' },
    { type: 'coins',   amount: 30, weight: 20, label: '30 Yabbie-Münzen' },
    { type: 'dr',      amount: 18, weight: 15, label: '18 DR' },
    { type: 'tickets', amount: 5,  weight: 12, label: '5 Tombola-Tickets' },
    { type: 'dr',      amount: 30, weight: 8,  label: '30 DR (Jackpot!)' },
  ],
};

export const PAID_WIN_LOOT_TABLES: Record<MetinType, LootEntry[]> = {
  feuer: [
    { type: 'tickets', amount: 1,  weight: 15, label: '1 Tombola-Ticket' },
    { type: 'tickets', amount: 2,  weight: 28, label: '2 Tombola-Tickets' },
    { type: 'coins',   amount: 20, weight: 20, label: '20 Yabbie-Münzen' },
    { type: 'dr',      amount: 10, weight: 15, label: '10 DR' },
    { type: 'tickets', amount: 3,  weight: 14, label: '3 Tombola-Tickets' },
    { type: 'tickets', amount: 4,  weight: 8,  label: '4 Tombola-Tickets (Bonus!)' },
  ],
  eis: [
    { type: 'tickets', amount: 2,  weight: 18, label: '2 Tombola-Tickets' },
    { type: 'tickets', amount: 3,  weight: 25, label: '3 Tombola-Tickets' },
    { type: 'coins',   amount: 30, weight: 18, label: '30 Yabbie-Münzen' },
    { type: 'dr',      amount: 15, weight: 15, label: '15 DR' },
    { type: 'tickets', amount: 4,  weight: 14, label: '4 Tombola-Tickets' },
    { type: 'tickets', amount: 5,  weight: 10, label: '5 Tombola-Tickets (Bonus!)' },
  ],
  donner: [
    { type: 'tickets', amount: 3,  weight: 12, label: '3 Tombola-Tickets' },
    { type: 'tickets', amount: 4,  weight: 18, label: '4 Tombola-Tickets' },
    { type: 'coins',   amount: 35, weight: 16, label: '35 Yabbie-Münzen' },
    { type: 'dr',      amount: 20, weight: 14, label: '20 DR' },
    { type: 'tickets', amount: 5,  weight: 16, label: '5 Tombola-Tickets' },
    { type: 'dr',      amount: 35, weight: 12, label: '35 DR (Jackpot!)' },
    { type: 'tickets', amount: 6,  weight: 12, label: '6 Tombola-Tickets (Bonus!)' },
  ],
};

export const CONSOLATION_LOOT: Record<MetinType, Omit<LootEntry, 'weight'>> = {
  feuer:  { type: 'coins', amount: 5,  label: '5 Yabbie-Münzen (Trostpreis)' },
  eis:    { type: 'coins', amount: 8,  label: '8 Yabbie-Münzen (Trostpreis)' },
  donner: { type: 'coins', amount: 12, label: '12 Yabbie-Münzen (Trostpreis)' },
};

export function getExtraHuntCost(purchaseCount: number): number {
  return purchaseCount < EXTRA_HUNT_COSTS.length
    ? EXTRA_HUNT_COSTS[purchaseCount]
    : EXTRA_HUNT_CAP;
}

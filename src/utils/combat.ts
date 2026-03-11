import { randomInt } from './random';
import {
  MetinType, ResistType, CombatRound,
  PLAYER_MAX_HP, PLAYER_ATK, COMBAT_ROUNDS,
  RESIST_MIN, RESIST_MAX, VALID_RESIST_TYPES, METIN_CONFIGS,
} from '../config/metinHunt.config';

export type ArmorSlot = { type: string | null; value: number };

export type ArmorRecord = {
  slot0Type: string | null; slot0Value: number;
  slot1Type: string | null; slot1Value: number;
  slot2Type: string | null; slot2Value: number;
  slot3Type: string | null; slot3Value: number;
};

export function armorToSlots(armor: ArmorRecord): ArmorSlot[] {
  return [
    { type: armor.slot0Type, value: armor.slot0Value },
    { type: armor.slot1Type, value: armor.slot1Value },
    { type: armor.slot2Type, value: armor.slot2Value },
    { type: armor.slot3Type, value: armor.slot3Value },
  ];
}

export function randomResist(): { type: ResistType; value: number } {
  return {
    type:  VALID_RESIST_TYPES[Math.floor(Math.random() * VALID_RESIST_TYPES.length)],
    value: randomInt(RESIST_MIN, RESIST_MAX),
  };
}

export function calcEffectiveResist(
  slots: ArmorSlot[],
  elements: Partial<Record<ResistType, number>>
): number {
  let total = 0;
  for (const [elemType, weight] of Object.entries(elements)) {
    const combined = slots.filter(s => s.type === elemType).reduce((sum, s) => sum + s.value, 0);
    total += (weight as number) * combined;
  }
  return total;
}

export function calcSuccessChance(metinType: MetinType, effectiveResist: number): number {
  const cfg = METIN_CONFIGS[metinType];
  return Math.min(92, cfg.baseSuccessChance + effectiveResist * cfg.resistMultiplier);
}

export function generateCombatLog(
  metinType: MetinType,
  playerWon: boolean,
  slots: ArmorSlot[]
): CombatRound[] {
  const cfg      = METIN_CONFIGS[metinType];
  const elements = Object.keys(cfg.elements) as ResistType[];

  const atkBias  = playerWon ? 1.35 : 0.72;
  const defBias  = playerWon ? 0.72 : 1.35;
  const critWin  = playerWon ? 0.18 : 0.07;
  const critLose = playerWon ? 0.07 : 0.18;

  let playerHp = PLAYER_MAX_HP;
  let metinHp  = cfg.maxHp;
  const rounds: CombatRound[] = [];

  for (let r = 1; r <= COMBAT_ROUNDS; r++) {
    const isLast     = r === COMBAT_ROUNDS;
    const playerCrit = Math.random() < critWin;
    const metinCrit  = Math.random() < critLose;
    const element    = elements[Math.floor(Math.random() * elements.length)];

    const elementResist = slots.filter(s => s.type === element).reduce((sum, s) => sum + s.value, 0);
    const dmgReduction  = Math.min(elementResist / 100, 0.80);
    const metinDmg  = Math.max(1, Math.round(cfg.baseAtk * (1 - dmgReduction) * defBias * (0.80 + Math.random() * 0.40) * (metinCrit  ? 1.80 : 1)));
    const playerDmg = Math.max(1, Math.round(PLAYER_ATK * atkBias * (0.80 + Math.random() * 0.40) * (playerCrit ? 2.0  : 1)));

    playerHp = Math.max(0, playerHp - metinDmg);
    metinHp  = Math.max(0, metinHp  - playerDmg);

    if (isLast) {
      if (playerWon) { metinHp = 0; playerHp = Math.max(playerHp, 5); }
      else           { playerHp = 0; metinHp  = Math.max(metinHp,  5); }
    }

    rounds.push({ round: r, playerHp, metinHp, metinDamage: metinDmg, playerDamage: playerDmg, playerCrit, metinCrit, element });
    if (metinHp <= 0 || playerHp <= 0) break;
  }

  return rounds;
}

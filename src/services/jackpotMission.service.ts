import prisma from '../lib/prisma';
import { addJackpotTickets } from './jackpot.service';

export type MissionType = 'hunt' | 'tombola' | 'shop';

const ALL_MISSIONS: MissionType[] = ['hunt', 'tombola', 'shop'];
const MISSION_TICKET_REWARD = 1;
const BONUS_TICKET_REWARD   = 2;

export const MISSION_THRESHOLDS: Record<MissionType, number> = {
  hunt:    3,
  tombola: 3,
  shop:    300,
};

export interface MissionResult {
  missionCompleted:  boolean;
  bonusAwarded:      boolean;
  ticketsAwarded:    number;
  totalTicketsToday: number;
}

export const checkAndCompleteMission = async (
  userId: number,
  date: string,
  mission: MissionType,
): Promise<MissionResult> => {
  const existing = await prisma.jackpotMissionClaim.findUnique({
    where: { userId_claimDate_missionType: { userId, claimDate: date, missionType: mission } },
  });
  if (existing) return { missionCompleted: false, bonusAwarded: false, ticketsAwarded: 0, totalTicketsToday: 0 };

  await prisma.jackpotMissionClaim.create({ data: { userId, claimDate: date, missionType: mission } });
  await addJackpotTickets(userId, MISSION_TICKET_REWARD);

  const [completedMissions, bonusAlreadyAwarded] = await Promise.all([
    prisma.jackpotMissionClaim.findMany({
      where: { userId, claimDate: date, missionType: { in: ALL_MISSIONS } },
    }),
    prisma.jackpotMissionClaim.findUnique({
      where: { userId_claimDate_missionType: { userId, claimDate: date, missionType: 'bonus' } },
    }),
  ]);

  let bonusAwarded = false;
  if (!bonusAlreadyAwarded && completedMissions.length === ALL_MISSIONS.length) {
    await prisma.jackpotMissionClaim.create({ data: { userId, claimDate: date, missionType: 'bonus' } });
    await addJackpotTickets(userId, BONUS_TICKET_REWARD);
    bonusAwarded = true;
  }

  const ticketsAwarded    = MISSION_TICKET_REWARD + (bonusAwarded ? BONUS_TICKET_REWARD : 0);
  const totalTicketsToday = completedMissions.length * MISSION_TICKET_REWARD
    + (bonusAlreadyAwarded || bonusAwarded ? BONUS_TICKET_REWARD : 0);

  return { missionCompleted: true, bonusAwarded, ticketsAwarded, totalTicketsToday };
};

export const getMissionOffset = async (userId: number, date: string, mission: MissionType): Promise<number> => {
  const record = await prisma.jackpotMissionOffset.findUnique({
    where: { userId_offsetDate_missionType: { userId, offsetDate: date, missionType: mission } },
  });
  return record?.offsetValue ?? 0;
};

export const getMissionStatus = async (userId: number, date: string) => {
  const claims = await prisma.jackpotMissionClaim.findMany({
    where: { userId, claimDate: date },
  });

  const completed = new Set(claims.map(c => c.missionType));
  return {
    hunt:    completed.has('hunt'),
    tombola: completed.has('tombola'),
    shop:    completed.has('shop'),
    bonus:   completed.has('bonus'),
  };
};

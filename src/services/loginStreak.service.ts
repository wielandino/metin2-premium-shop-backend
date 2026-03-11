import prisma from '../lib/prisma';
import {
  STREAK_COIN_REWARDS,
  STREAK_DR_THRESHOLD,
  STREAK_DR_REWARD,
  STREAK_YABBIE_BONUS_PERCENT,
} from '../config/streakConfig';
import { getCurrentDate } from '../utils/date';

async function getOrCreateStreak(userId: number) {
  return prisma.loginStreak.upsert({
    where: { userId },
    update: {},
    create: { userId, currentStreak: 0, longestStreak: 0 },
  });
}

function calcBonusPercent(currentStreak: number): number {
  if (currentStreak < STREAK_DR_THRESHOLD) return 0;
  return STREAK_YABBIE_BONUS_PERCENT * (currentStreak - STREAK_DR_THRESHOLD + 1);
}

export async function getStreakStatus(userId: number) {
  const streak = await getOrCreateStreak(userId);
  return {
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
    canClaimToday: streak.lastClaimedDate !== getCurrentDate(),
    bonusPercent:  calcBonusPercent(streak.currentStreak),
  };
}

export async function claimLoginStreak(userId: number) {
  const streak = await getOrCreateStreak(userId);
  const today  = getCurrentDate();

  if (streak.lastClaimedDate === today) {
    return { streakDay: streak.currentStreak, coinsEarned: 0, drEarned: 0, bonusPercent: calcBonusPercent(streak.currentStreak), alreadyClaimed: true };
  }

  const newStreak   = streak.lastClaimedDate === getCurrentDate(-1) ? streak.currentStreak + 1 : 1;
  const newLongest  = Math.max(newStreak, streak.longestStreak);
  const bonusPercent = calcBonusPercent(newStreak);
  const coinsEarned = newStreak < STREAK_DR_THRESHOLD ? (STREAK_COIN_REWARDS[newStreak] ?? 0) : 0;
  const drEarned    = newStreak >= STREAK_DR_THRESHOLD ? STREAK_DR_REWARD : 0;

  await prisma.loginStreak.update({
    where: { userId },
    data: { currentStreak: newStreak, longestStreak: newLongest, lastClaimedDate: today },
  });

  await prisma.user.update({
    where: { id: userId },
    data: {
      yabbieCoins: { increment: coinsEarned },
      drBalance:   { increment: drEarned },
    },
  });

  return { streakDay: newStreak, coinsEarned, drEarned, bonusPercent, alreadyClaimed: false };
}

export async function getStreakBonusPercent(userId: number): Promise<number> {
  const streak = await getOrCreateStreak(userId);
  return calcBonusPercent(streak.currentStreak);
}

export async function getAdminYabbieBonusPercent(): Promise<number> {
  const setting = await prisma.globalSetting.findUnique({ where: { key: 'yabbieBonusPercent' } });
  return setting ? parseFloat(setting.value) || 0 : 0;
}

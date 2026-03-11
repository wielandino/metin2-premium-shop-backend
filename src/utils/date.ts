const BERLIN_TZ = 'Europe/Berlin';

export function formatDate(date: Date): string {
  return date.toLocaleDateString('sv-SE', { timeZone: BERLIN_TZ });
}

export function getCurrentDate(offsetDays = 0): string {
  const d = new Date();
  if (offsetDays !== 0) d.setDate(d.getDate() + offsetDays);
  return formatDate(d);
}

export function startOfDay(date: string): Date {
  return new Date(`${date}T00:00:00+01:00`);
}

export function isoWeek(date: Date): { weekNumber: number; year: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dow = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dow);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return {
    weekNumber: Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7),
    year: d.getUTCFullYear(),
  };
}

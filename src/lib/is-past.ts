/** Le jour du groupe est passé, complet ou non (le jour même reste affiché). */
export function isExpiredGroup(group: { date: string }): boolean {
  return isMatchPast(group.date, '23:59');
}

export function isMatchPast(date: string, time: string | null): boolean {
  if (!time) return false;
  const matchDateTime = new Date(`${date}T${time}:00`);
  return matchDateTime.getTime() < Date.now();
}

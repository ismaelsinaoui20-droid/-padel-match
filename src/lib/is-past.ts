/** Groupe resté incomplet alors que son jour est passé (le jour même reste affiché). */
export function isExpiredGroup(group: { date: string; status: string }): boolean {
  return group.status === 'OPEN' && isMatchPast(group.date, '23:59');
}

export function isMatchPast(date: string, time: string | null): boolean {
  if (!time) return false;
  const matchDateTime = new Date(`${date}T${time}:00`);
  return matchDateTime.getTime() < Date.now();
}

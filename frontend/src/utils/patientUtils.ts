export const AVATAR_COLORS = [
  'from-cyan-500 to-blue-600',
  'from-violet-500 to-purple-600',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-indigo-500 to-blue-600',
];

export function getInitialColor(id: number): string {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

export function getInitials(name: string): string {
  if (!name) return '?';
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getRiskLevel(age: number, conditions: string): { label: string; color: string } {
  const hasConditions = Boolean(conditions && conditions.trim().length > 0);
  if (age > 65 && hasConditions) return { label: 'High', color: 'text-rose-400' };
  if (age > 60 || hasConditions) return { label: 'Moderate', color: 'text-amber-400' };
  if (age > 45) return { label: 'Watch', color: 'text-cyan-400' };
  return { label: 'Low', color: 'text-emerald-400' };
}

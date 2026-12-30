export type DatedRoutine = {
  id: string;
  name: string;
  startDate?: string;
  assignedDate?: string;
  createdAt: string;
};

export type Period<T> = { key: string; label: string; routines: T[] };

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
  'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const argentina = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Argentina/Buenos_Aires',
  year: 'numeric',
  month: '2-digit',
});

const argentinaMonth = (date: Date): string => {
  const parts = argentina.formatToParts(date);
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}`;
};

const monthKey = (value: string): string =>
  // Una fecha elegida en un calendario llega como medianoche UTC: vale el día escrito.
  /T00:00:00(\.000)?Z$/.test(value) ? value.slice(0, 7) : argentinaMonth(new Date(value));

export function splitRoutinesByPeriod<T extends DatedRoutine>(
  routines: T[],
  now: Date,
): { current: Period<T> | null; previous: Period<T>[] } {
  const groups = new Map<string, T[]>();
  routines.forEach(routine => {
    const key = monthKey(routine.startDate || routine.assignedDate || routine.createdAt);
    groups.set(key, [...(groups.get(key) ?? []), routine]);
  });

  const toPeriod = (key: string): Period<T> => ({
    key,
    label: `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`,
    routines: [...groups.get(key)!].sort((a, b) =>
      a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' })),
  });

  const newestFirst = Array.from(groups.keys()).sort().reverse();
  const today = argentinaMonth(now);
  const currentKey = newestFirst.find(key => key <= today) ?? newestFirst[newestFirst.length - 1];

  if (!currentKey) return { current: null, previous: [] };

  return {
    current: toPeriod(currentKey),
    previous: newestFirst.filter(key => key < currentKey).map(toPeriod),
  };
}

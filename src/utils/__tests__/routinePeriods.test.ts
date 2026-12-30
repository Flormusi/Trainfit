import { splitRoutinesByPeriod } from '../routinePeriods';

const r = (name: string, startDate?: string, createdAt = '2026-07-10T15:00:00.000Z') =>
  ({ id: name, name, startDate, createdAt });
const d = (x: string) => `${x}T00:00:00.000Z`;
const names = (p: any) => p.routines.map((x: any) => x.name);
const dic = new Date('2026-12-30T15:00:00Z');
const data = [r('Dia 1 Julio', d('2026-07-01')), r('Dia 2 DIC', d('2026-12-01')),
  r('DIA 2 SEPT', d('2026-09-01')), r('Dia 1 DIC', d('2026-12-01'))];

test('muestra solo diciembre, ordenado', () => {
  const { current, previous } = splitRoutinesByPeriod(data, dic);
  expect(current!.label).toBe('Diciembre 2026');
  expect(names(current)).toEqual(['Dia 1 DIC', 'Dia 2 DIC']);
  expect(previous.map(p => p.key)).toEqual(['2026-09', '2026-07']);
});

test('en enero sin rutinas nuevas sigue diciembre', () => {
  expect(splitRoutinesByPeriod(data, new Date('2027-01-05T15:00:00Z')).current!.key).toBe('2026-12');
});

test('las de enero cargadas en diciembre esperan a enero', () => {
  const all = [...data, r('Dia 1 ENE', d('2027-01-01'))];
  expect(splitRoutinesByPeriod(all, dic).current!.key).toBe('2026-12');
  const ene = splitRoutinesByPeriod(all, new Date('2027-01-01T15:00:00Z'));
  expect(ene.current!.key).toBe('2027-01');
  expect(ene.previous[0].key).toBe('2026-12');
});

test('solo futuras: la más próxima', () => {
  const f = [r('B', d('2027-03-01')), r('A', d('2027-02-01'))];
  expect(splitRoutinesByPeriod(f, dic).current!.key).toBe('2027-02');
});

test('sin fechas de asignación usa createdAt en hora argentina', () => {
  const { current } = splitRoutinesByPeriod([r('A', undefined, '2026-12-01T01:00:00.000Z')], dic);
  expect(current!.key).toBe('2026-11');
});

test('sin rutinas', () => {
  expect(splitRoutinesByPeriod([], dic)).toEqual({ current: null, previous: [] });
});

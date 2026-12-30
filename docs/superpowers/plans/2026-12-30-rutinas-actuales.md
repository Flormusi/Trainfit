# Rutinas actuales en el inicio del alumno: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (o superpowers:subagent-driven-development). Pasos con `- [ ]`.

**Goal:** El inicio del alumno muestra solo las rutinas del mes vigente y deja las demás en "Ver rutinas anteriores".

**Architecture:** El servidor devuelve las fechas de asignación de cada rutina. Una función pura en la pantalla agrupa por mes y el dashboard la dibuja.

**Tech Stack:** Node, Express, Prisma, Jest (servidor); React, Vite, Jest (pantalla).

**Spec:** `docs/superpowers/specs/2026-12-30-rutinas-actuales-design.md`

## Global Constraints
- Fecha de una rutina: `startDate`, si no `assignedDate`, si no `createdAt`.
- Meses en hora de Argentina (`America/Argentina/Buenos_Aires`).
- No se borran datos ni se cambia la base ni el panel del entrenador.
- Servidor: `~/Desktop/trainfit-backend-clean`. Pantalla: `~/Desktop/Trainfit` (Vercel publica su `main`).
- Cada repo en su rama `feat/rutinas-actuales` desde `origin/main`, en un worktree aparte, para no tocar las ramas ni archivos locales actuales.
- No fusionar sin permiso. Primero el servidor, después la pantalla.

## Review Focus
- Fecha elegida en un calendario (`2026-12-01T00:00:00.000Z`): es 1 de diciembre, no 30 de noviembre.
- Rutina vieja reasignada: cuenta en el mes de la asignación nueva.
- Cambio de año: en enero de 2027, diciembre de 2026 es anterior.
- Pestaña elegida que ya no existe al recargar: se muestra la primera.
- Rutina sin ejercicios: aparece igual, sin vista previa.

---

### Task 1: El servidor conserva las fechas de asignación

**Files:**
- Create: `src/utils/mergeRoutineAssignments.ts`
- Create: `src/utils/__tests__/mergeRoutineAssignments.test.ts`
- Modify: `src/controllers/client.controller.ts` (rama `CLIENT` de `getClientRoutines`)

**Interfaces:**
- Produces: `mergeRoutineAssignments(direct: Array<{id: string}>, assignments: Array<{id: string; assignedDate: Date; startDate: Date; endDate: Date; routine: {id: string}}>): any[]`. Cada rutina asignada lleva `assignedDate`, `startDate`, `endDate`, `assignmentId`.

- [ ] **Step 1: Prueba que falla**

```ts
const a = (id: string, routineId: string, day: string) => ({
  id, assignedDate: new Date(day), startDate: new Date(day), endDate: new Date(day),
  routine: { id: routineId },
});

test('una rutina directa recibe las fechas de su asignación más reciente', () => {
  const out = mergeRoutineAssignments([{ id: 'r1' }], [a('n', 'r1', '2026-12-01'), a('v', 'r1', '2026-07-01')]);
  expect(out).toHaveLength(1);
  expect(out[0]).toMatchObject({ id: 'r1', assignmentId: 'n', startDate: new Date('2026-12-01') });
});

test('suma las asignadas sin duplicar y deja intactas las que no tienen asignación', () => {
  const out = mergeRoutineAssignments([{ id: 'r1' }], [a('x', 'r2', '2026-12-01')]);
  expect(out.map(r => r.id)).toEqual(['r1', 'r2']);
  expect(out[0]).toEqual({ id: 'r1' });
});
```

- [ ] **Step 2:** `npx jest mergeRoutineAssignments` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar la función y reemplazar con ella la combinación de la rama `CLIENT`.
- [ ] **Step 4:** `npx jest mergeRoutineAssignments` → PASS. `npx tsc --noEmit` → sin errores nuevos en los archivos tocados.
- [ ] **Step 5:** Commit `fix: keep assignment dates in client routine list`.

### Task 2: Regla del mes vigente

**Files (Trainfit):**
- Create: `src/utils/routinePeriods.ts`
- Create: `src/utils/__tests__/routinePeriods.test.ts`
- Modify: `package.json` (agregar `ts-jest@^29` en desarrollo; falta y `npm test` no corre sin él)

**Interfaces:**
- Produces:
  - `type DatedRoutine = { id: string; name: string; startDate?: string; assignedDate?: string; createdAt: string }`
  - `type Period<T> = { key: string /* '2026-12' */; label: string /* 'Diciembre 2026' */; routines: T[] }`
  - `splitRoutinesByPeriod<T extends DatedRoutine>(routines: T[], now: Date): { current: Period<T> | null; previous: Period<T>[]; }`

Reglas: vigente es el mes más reciente que no pase del mes de `now`; si todos son futuros, el más próximo. `previous` son los meses anteriores al vigente, del más nuevo al más viejo; los futuros no se muestran. Dentro de un mes, orden por nombre con `localeCompare(..., 'es', { numeric: true, sensitivity: 'base' })`. Un valor que termina en `T00:00:00.000Z` es una fecha de calendario: su mes es el que dice el texto.

- [ ] **Step 1: Pruebas que fallan**

```ts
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
```

- [ ] **Step 2:** `npm install -D ts-jest@^29`, luego `npx jest routinePeriods` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar `splitRoutinesByPeriod`. Mes argentino con `Intl.DateTimeFormat` y `timeZone`.
- [ ] **Step 4:** `npx jest routinePeriods` → 6 PASS.
- [ ] **Step 5:** Commit `feat: group client routines by month`.

### Task 3: El dashboard

**Files:**
- Modify: `src/pages/ClientDashboard/ClientDashboard.tsx` (estado cerca de la línea 229; tarjeta "TU RUTINA", líneas 1075 en adelante)

**Interfaces:**
- Consumes: `splitRoutinesByPeriod` (Task 2) y `assignedRoutines` de `useClientRoutines()`.

- [ ] **Step 1:** La tarjeta usa `current.routines` en pestañas, vista previa y "Ver detalles". Si el índice elegido no existe, vale 0.
- [ ] **Step 2:** Título: `💪 RUTINA DE <MES EN MAYÚSCULAS>`; sin rutinas, `💪 TU RUTINA`.
- [ ] **Step 3:** Si `previous` no está vacío, botón `Ver rutinas anteriores` / `Ocultar rutinas anteriores`. Desplegado: cada `label` con sus nombres; tocar uno abre el modal de detalle existente.
- [ ] **Step 4:** `npm run build` → termina sin errores.
- [ ] **Step 5:** Levantar la pantalla en local con datos inventados (sin la base real) y sacar captura en celular y escritorio: pestañas solo de diciembre y lista anterior desplegable.
- [ ] **Step 6:** Commit `feat: show only current routines on client dashboard`, incluyendo `docs/superpowers/`.

### Task 4: Publicar (con permiso en cada paso)
- [ ] Subir la rama del servidor y abrir PR. Tras el permiso, fusionar y comprobar en Render que quede Live y `/api/health` responda 200.
- [ ] Subir la rama de la pantalla y abrir PR. Revisar la vista previa de Vercel.
- [ ] Tras el permiso, fusionar y comprobar con un alumno real que se vean solo las de diciembre.

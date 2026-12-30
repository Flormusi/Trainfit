# Dashboard del alumno: mostrar solo las rutinas actuales

## Objetivo
El inicio muestra hoy todas las rutinas asignadas, así que se acumulan mes a mes. Debe mostrar solo las del mes vigente y dejar las anteriores en otro lugar.

## Qué se ve
- Título "Rutina de <mes>", con las pestañas solo de ese mes, ordenadas por nombre (Día 1, Día 2).
- Debajo, "Ver rutinas anteriores": se despliega una lista agrupada por mes, de la más nueva a la más vieja. Cada una abre el mismo detalle de hoy.
- "Ver detalles" no cambia.

## Regla para saber cuáles son las actuales
- Fecha de cada rutina: inicio de la asignación; si no hay, fecha de asignación; si no hay, fecha de creación.
- Si una rutina se asignó más de una vez, vale la asignación más reciente.
- Mes vigente: el mes más reciente con rutinas que no sea posterior al actual.
- Si empieza un mes y no hay rutinas nuevas, se siguen mostrando las últimas.
- Las cargadas por adelantado aparecen recién cuando llega su mes. Si solo hay rutinas futuras, se muestran las del mes más próximo.
- El mes se calcula en hora de Argentina.

## Enfoques considerados
1. **Por fecha, automático (elegido).** Sin trabajo extra para el entrenador. Depende de que las fechas reflejen el mes.
2. Por vigencia entre inicio y fin. Puede dejar la pantalla vacía si las fechas vencen.
3. Archivado manual. Exacto, pero suma un paso cada mes.

## Cambios
- **Servidor** (`trainfit-backend-clean`): el listado de rutinas del alumno debe devolver las fechas de asignación también cuando la rutina ya está ligada al alumno (hoy se pierden).
- **Pantalla** (`Trainfit`, `src/pages/ClientDashboard`): filtrar, agrupar y agregar "rutinas anteriores". Confirmar antes que Vercel publica desde ahí.

## Fuera de alcance
Borrar rutinas, cambiar el panel del entrenador, rediseñar el resto del inicio.

## Cómo se comprueba
Pruebas de la regla con: el ejemplo real (Julio, Agosto, Septiembre, Diciembre muestra solo Diciembre), enero sin rutinas nuevas, rutinas de enero cargadas en diciembre, rutina sin fechas y alumno sin rutinas.

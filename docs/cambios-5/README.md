# SmartAudit efr · Cambios 5 (Fase 3)

**Fecha:** 10 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Informe anterior:** [cambios 4, resultados y revisión](../presentacion/informe-cambios-4.md)

«Cambios 5» es el sprint que termina la Fase 3: convertir las entrevistas en el informe de auditoría. Además, deja la
plataforma lista para enviar correos reales y recoge las peticiones de F+f sobre el máximo de entrevistas y la forma de
preguntar. Cada componente tiene su carpeta, con las capturas en `img/` y un `informe.md`. El informe explica cada captura
y sirve de guion para la presentación.

## Componentes

### Del informe de auditoría

| # | Componente | Qué aporta | Capturas | Decisión |
|---|---|---|---|---|
| 4 | [Exportación a Excel](04-exportacion-excel/informe.md) | Excel con el resumen, las tablas 7.1 y 7.2, una fila por persona (sin identificarla), los comentarios y la leyenda de códigos | 7 | 104 |
| 5 | [Anonimización de comentarios](05-anonimizacion/informe.md) | Los comentarios abiertos pierden nombres, teléfonos y correos antes de usarse; el auditor ve el original y puede corregir | 5 | 101 |
| 6 | [Síntesis con IA (7.3)](06-sintesis-ia/informe.md) | Borrador de la IA «pendiente de contraste», con aviso de cifras que no están en las tablas, versiones y aprobación del auditor | 8 | 102 |
| 9 | [Panel técnico](09-panel-tecnico/informe.md) | Finalización, duración, repreguntas, revisión manual y coste de la IA frente a los criterios de aceptación | 5 | 103 |

### De la auditoría y la entrevista

| # | Componente | Qué aporta | Capturas | Decisión |
|---|---|---|---|---|
| 10 | [Máximo de entrevistas: mínimo + 50 %](10-maximo-entrevistas/informe.md) | El máximo de completadas no puede pasar del mínimo más un 50 %; el porcentaje es un ajuste | 3 | 100 |
| 15 | [Reformulaciones aprobadas](15-reformulaciones/informe.md) | La IA vuelve a preguntar con la reformulación aprobada por F+f; P1 con su texto oficial revisado | 5 | 108 |

### De los correos y los envíos

| # | Componente | Qué aporta | Capturas | Decisión |
|---|---|---|---|---|
| 11 | [Correo real por Google Workspace](11-correo-smtp/informe.md) | Los correos salen de info@bumii.ai; los superadministradores ven la configuración y envían una prueba | 3 | 105 |
| 12 | [Textos de los correos editables](12-textos-de-correos/informe.md) | Editor de los cuatro correos por idioma, con vista previa, datos obligatorios, versiones y prueba | 4 | 106 |
| 13 | [Nada se envía sin «Guardar»](13-envios-guardar/informe.md) | El auditor revisa a quién, cuándo y qué se enviará antes de confirmarlo; puede reenviar las invitaciones | 5 | 107 |
| 14 | [El acceso llega solo por correo](14-acceso-por-correo/informe.md) | El servidor de pruebas ya no muestra enlaces en pantalla ni «ver enlace»; superadministradores con su correo real | 3 | 107 (y 98) |

Los números de carpeta son los de los componentes del sprint; no son consecutivos.

## Orden sugerido para presentar

1. **La entrevista:** 15 → 10. Cómo pregunta ahora la IA y cuántas entrevistas se piden.
2. **Los envíos:** 13 → 12 → 11 → 14. El auditor confirma los envíos, el texto de los correos es editable, los correos
   salen de verdad y el acceso solo llega por correo.
3. **El informe:** 5 → 6 → 4 → 9. Primero se protege el texto de las personas, después la IA redacta con él, después se
   exporta todo y al final se ven las cifras de funcionamiento.

## Qué necesitamos de la Fundación

Cada informe termina con sus preguntas. Las principales:

- **Revisar las reformulaciones** y decir si quiere reformulación para las demás preguntas ([#15](15-reformulaciones/informe.md)).
- **Confirmar el 50 %** del máximo ([#10](10-maximo-entrevistas/informe.md)).
- **Revisar los textos de los correos** y aprobar sus traducciones ([#12](12-textos-de-correos/informe.md)).
- **Remitente definitivo** de los correos ([#11](11-correo-smtp/informe.md)).
- **Confirmar los criterios de aceptación** del panel técnico ([#9](09-panel-tecnico/informe.md)).

## Sobre las capturas

- Se hicieron **en local**, con la **IA simulada** y **datos sintéticos**. Las organizaciones, las personas y las
  direcciones de correo son ficticias.
- Las pantallas que cambian en el servidor de pruebas (correo por Google Workspace, sin enlace de acceso en pantalla, sin
  «ver enlace») se muestran **como se ven allí**. En https://efr-staging.bumii.ai se puede repetir el recorrido con
  Gemini.
- Para regenerarlas, con `npm run dev:local` recién arrancado y la web en marcha:
  - componentes 4, 5, 6 y 9: `npx playwright test -c e2e/screenshots.config.ts cambios5.spec` (guion en
    `e2e/presentation/cambios5.spec.ts`);
  - componentes 10 a 15: `npx playwright test -c e2e/screenshots.config.ts cambios5-sprint` (guion en
    `e2e/presentation/cambios5-sprint.spec.ts`).

## Qué falta de la Fase 3

- **Word y PDF** del informe con el formato de la plantilla ed6 (secciones 7.1 a 7.3), y el estado «informe generado».
  Para eso necesitamos la plantilla ed6 en Word.
- **Comprobación con los Excel reales** de una auditoría inicial y de una de renovación.

Detalle técnico: decisiones 100 a 108 en [`docs/decisiones.md`](../decisiones.md).

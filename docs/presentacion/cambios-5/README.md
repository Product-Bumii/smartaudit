# SmartAudit efr · Cambios 5 (Fase 3)

**Fecha:** 9 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Informe anterior:** [cambios 4, resultados y revisión](../informe-cambios-4.md)

«Cambios 5» es el sprint que termina la Fase 3: convertir las entrevistas en el informe de auditoría. Este documento
presenta cuatro de sus componentes. Cada uno tiene su carpeta, con las capturas en `img/` y un `informe.md` que explica
cada captura y sirve de guion para la presentación.

| # | Componente | Qué aporta | Capturas |
|---|---|---|---|
| 4 | [Exportación a Excel](04-exportacion-excel/informe.md) | Excel con el resumen, las tablas 7.1 y 7.2, una fila por persona (sin identificarla), los comentarios y la leyenda de códigos | 7 |
| 5 | [Anonimización de comentarios](05-anonimizacion/informe.md) | Los comentarios abiertos pierden nombres, teléfonos y correos antes de usarse; el auditor ve el original y puede corregir | 5 |
| 6 | [Síntesis con IA (7.3)](06-sintesis-ia/informe.md) | Borrador de la IA «pendiente de contraste», con aviso de cifras que no están en las tablas, versiones y aprobación del auditor | 8 |
| 9 | [Panel técnico](09-panel-tecnico/informe.md) | Finalización, duración, repreguntas, revisión manual y coste de la IA frente a los criterios de aceptación | 5 |

Orden sugerido para presentar: **5 → 6 → 4 → 9**. Primero se protege el texto de las personas, después la IA redacta con
él, después se exporta todo y al final se ven las cifras de funcionamiento.

## Sobre las capturas

- Se hicieron **en local**, con la **IA simulada** y **datos sintéticos**: una auditoría de renovación con excelencia y
  Bienestar de una organización ficticia, con 8 entrevistas completadas. Ninguna persona existe.
- La IA simulada escribe una síntesis mecánica y estima los tokens. En el servidor de pruebas
  (https://efr-staging.bumii.ai) se puede repetir el recorrido con Gemini.
- Las capturas se regeneran con `npx playwright test -c e2e/screenshots.config.ts cambios5` (guion en
  `e2e/presentation/cambios5.spec.ts`).

## Qué falta de la Fase 3

- **Word y PDF** del informe con el formato de la plantilla ed6 (secciones 7.1 a 7.3), y el estado «informe generado».
  Para eso necesitamos la plantilla ed6 en Word.
- **Comprobación con los Excel reales** de una auditoría inicial y de una de renovación.

Detalle técnico: decisiones 101 a 104 en [`docs/decisiones.md`](../../decisiones.md).

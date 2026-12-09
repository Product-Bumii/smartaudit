# Cambios 5 · #4 Exportación a Excel

**Fecha:** 9 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente de la Fase 3:** #4 · Exportación a Excel (decisión 104)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

El auditor descarga en un clic un Excel con todos los resultados de la auditoría: las mismas tablas que ve en la
plataforma (7.1 y 7.2), una fila por persona con sus datos demográficos y sus respuestas codificadas, y los comentarios
anonimizados. Sustituye a la tabulación a mano que hoy se hace en Excel.

Las capturas se hicieron **en local**, con la **IA simulada** (no Gemini) y **datos sintéticos**: una auditoría de
renovación con excelencia y Bienestar, con 8 entrevistas completadas. Las hojas del Excel se muestran tal como las genera
la plataforma.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Descarga el Excel desde la pantalla de resultados | Un clic; sin copiar ni pegar | 01 |
| Hoja **Resumen**: datos de la auditoría, mínimo, completadas y cómo se calcula | El Excel se entiende solo, sin abrir la plataforma | 02 |
| Hojas **7.1** y **7.2** con las mismas cifras que la plataforma | Una sola fuente de verdad: el cálculo es el mismo código | 03, 04 |
| Hoja **Por persona**: demográficos y códigos, sin correo ni identificadores, en orden aleatorio | Permite análisis propios sin poner en riesgo a nadie | 05 |
| Hoja **Comentarios**: anonimizados y sin datos demográficos | P10, P14 y P15 son texto libre disociado | 06 |
| Hoja **Leyenda** con cada código y su texto en español | Los códigos internos se leen sin ayuda | 07 |
| Cada descarga queda registrada | Trazabilidad de las exportaciones | — |

---

## 01 · El botón «Descargar Excel»

![Botón descargar Excel](img/01-resultados-boton-excel.png)

En la pantalla de resultados hay un botón nuevo, **«Descargar Excel»**, junto a la revisión, las respuestas individuales
y la síntesis. Lo tienen el auditor responsable y la Fundación; el coordinador, no. Cada descarga queda en el registro de
actividad.

El archivo se llama `smartaudit-<referencia de la auditoría>-resultados.xlsx`.

## 02 · Hoja «Resumen»

![Hoja Resumen](img/02-excel-resumen.png)

La primera hoja reúne los datos de la auditoría: organización, referencia, norma, tipo de auditoría, excelencia,
Bienestar, personas en el alcance, mínimo exigido, entrevistas completadas, respuestas pendientes de revisión, ventana,
modalidad y versión del cuestionario.

Debajo explica **cómo se calcula**: solo cuentan las entrevistas completadas y los porcentajes se calculan sobre las
respuestas válidas, con un decimal. Si quedan respuestas pendientes de revisión o hay grupos de menos de 3 personas, lo
avisa.

## 03 · Hoja «7.1 Entrevistas»

![Hoja 7.1](img/03-excel-7-1.png)

Número de entrevistas por modalidad («Entrevista escrita asistida por IA») y la tabla cruzada de sexo por tramo de edad,
con sus totales. Es la sección 7.1 del informe ed6.

## 04 · Hoja «7.2 Resultados»

![Hoja 7.2](img/04-excel-7-2.png)

Una tabla por pregunta, con las opciones, el número de respuestas y el porcentaje (en formato porcentaje de Excel, con
un decimal). Debajo de cada tabla: **n** (respuestas válidas), abstenciones y, si las hay, respuestas sin respuesta
válida o pendientes de revisión. Se aplican las reglas especiales: en P2 el porcentaje es de personas y puede sumar más
de 100 %; P7.1 solo cuenta a quien excede la jornada, y en P8 «No sabe / No contesta» aparece «fuera de la base». Los
textos de «Otros» se listan, anonimizados.

## 05 · Hoja «Por persona»

![Hoja Por persona](img/05-excel-por-persona.png)

Una fila por entrevista completada: los datos demográficos de la muestra y el código de la respuesta a cada pregunta
(P2 puede tener varios). **No hay correo, código de acceso ni ningún identificador**, y las filas van en orden aleatorio
para que no se puedan cruzar con la muestra cargada. Una celda vacía significa que la pregunta no se planteó a esa
persona. La primera fila queda fija al desplazarse.

## 06 · Hoja «Comentarios»

![Hoja Comentarios](img/06-excel-comentarios.png)

Los comentarios abiertos (P14, P15 y P10), **anonimizados y sin datos demográficos**, agrupados por pregunta y
mezclados. Los nombres, teléfonos y correos aparecen sustituidos por marcadores como `[nombre]` o `[teléfono]` (ver el
componente [#5 · Anonimización](../05-anonimizacion/informe.md)).

## 07 · Hoja «Leyenda»

![Hoja Leyenda](img/07-excel-leyenda.png)

Cada pregunta con su texto oficial en español, sus códigos internos y la etiqueta de cada opción, más los códigos
comunes a todas las preguntas: `ABSTENCION`, `SIN_RESPUESTA_VALIDA` y `PENDIENTE_REVISION`.

---

## Qué necesitamos de la Fundación

1. **Los Excel reales** de una auditoría inicial y de una de renovación, anonimizados, para comparar el formato y las
   cifras con los que genera la plataforma.
2. **Confirmar las hojas:** ¿falta alguna que hoy usen los auditores, o sobra alguna?

## Notas para quien presente

- Las cifras son de un ejemplo sintético de 8 entrevistas; no son resultados reales.
- El Excel usa exactamente el mismo cálculo que la pantalla de resultados, cubierto por pruebas automáticas.
- El Word y el PDF del informe (plantilla ed6) llegan en el siguiente bloque, cuando tengamos la plantilla.
- Detalle técnico: decisión 104 en [`docs/decisiones.md`](../../../decisiones.md).

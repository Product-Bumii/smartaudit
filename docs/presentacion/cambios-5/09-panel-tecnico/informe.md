# Cambios 5 · #9 Panel técnico

**Fecha:** 9 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente de la Fase 3:** #9 · Panel técnico (decisión 103)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

Un panel para los superadministradores que muestra, con cifras, **cómo funcionan las entrevistas y la IA** frente a los
criterios de aceptación del proyecto: cuántas entrevistas se terminan, cuánto duran, cuántas repreguntas hace la IA,
cuántas respuestas acaban en revisión manual y cuánto cuesta la IA. Es la base para medir el piloto de la Fase 4.

Las capturas se hicieron **en local**, con la **IA simulada** (no Gemini) y **datos sintéticos**: una sola auditoría con
8 entrevistas. Por eso los tokens son estimados y la duración es 0 minutos: las entrevistas sintéticas se respondieron de
forma automática, en segundos.

---

## En una página

| Qué muestra el panel | Objetivo | Capturas |
|---|---|---|
| Entrevistas completadas sobre iniciadas | ≥ 80 % | 01, 02 |
| Duración mediana de una entrevista | ≤ 10 minutos | 01, 02 |
| Respuestas enviadas a revisión manual | ≤ 10 % de las respuestas cerradas | 01, 02 |
| Repreguntas por entrevista, por motivo | — (se observa) | 01, 02 |
| Llamadas a la IA, fallos, tokens y coste estimado por entrevista | — (se observa) | 01, 02 |
| Las mismas cifras **por auditoría** | Detectar auditorías con problemas | 03 |
| Precios del modelo de IA para estimar el coste | Solo los cambia Bumii | 04 |

El panel **solo contiene cifras**: ninguna respuesta, comentario ni persona.

---

## 01 · El panel técnico

![Panel técnico](img/01-panel-tecnico.png)

El panel indica primero el proveedor de IA en uso. Aquí es el simulado, y avisa de que los tokens son estimados. Debajo,
el bloque **«Todas las auditorías»** con los indicadores principales. Los que tienen objetivo llevan una etiqueta
**«Cumple»** o **«No cumple»**.

## 02 · Totales y criterios de aceptación

![Totales y criterios](img/02-panel-totales-y-criterios.png)

- **Completadas sobre iniciadas:** 100 % (8 de 8). Objetivo ≥ 80 %.
- **Duración mediana:** desde que la persona empieza la entrevista hasta que la completa. Objetivo ≤ 10 minutos.
- **Respuestas a revisión:** 0,9 % (1 de 116 respuestas cerradas). Objetivo ≤ 10 %.
- **Repreguntas por entrevista:** 0,25 (2 en total).
- **Coste estimado de IA por entrevista completada**, y el total.
- **Llamadas a la IA**, con las que fallaron y los tokens de entrada y de salida.

Debajo, dos tablas. La primera reparte las repreguntas por **motivo**: la persona pregunta qué significa algo, se
confirma una interpretación, la respuesta es ambigua o está fuera de tema. La segunda reparte las llamadas a la IA por
**uso**: clasificar respuestas, redactar repreguntas, reformular preguntas, anonimizar comentarios y redactar la
síntesis.

## 03 · Por auditoría

![Por auditoría](img/03-panel-por-auditoria.png)

Una fila por auditoría con muestra, iniciadas, completadas, porcentaje de finalización, duración mediana, repreguntas por
entrevista, porcentaje a revisión, llamadas a la IA y coste por entrevista. Lo que no cumple el objetivo sale en rojo; el
nombre lleva a la ficha de la auditoría.

## 04 · Precios para estimar el coste

![Precios](img/04-panel-precios.png)

El coste se estima con el precio por millón de tokens del modelo (entrada y salida) y la moneda. Por defecto son los
precios públicos de Gemini 2.5 Flash: 0,30 USD de entrada y 2,50 USD de salida. **Solo el equipo de Bumii puede
cambiarlos**: la Fundación los ve, pero no los edita. El cambio queda registrado.

## 05 · En el menú

![Menú](img/05-menu-panel-tecnico.png)

El panel aparece como **«Panel técnico»** en el menú de los dos superadministradores (Bumii y Fundación). Los
coordinadores y los auditores no lo ven.

---

## De dónde salen las cifras

- **Entrevistas, repreguntas y revisiones:** de las propias entrevistas, que ya guardaban cada paso.
- **Uso de la IA:** cada llamada a la IA deja una fila con la auditoría, el uso, el modelo, los tokens y si falló.
  **Nunca guarda el contenido** de la llamada: ni preguntas, ni respuestas, ni comentarios.
- **Tokens:** con Gemini son los que informa el propio proveedor; con la IA simulada, una estimación por la longitud de
  los textos.
- **Coste:** tokens por precio. Es una estimación; la factura real es la del proveedor.

## Qué necesitamos de la Fundación

1. **Confirmar los criterios de aceptación** que muestra el panel (≥ 80 % de finalización, ≤ 10 minutos de mediana,
   ≤ 10 % a revisión), que son los de la Fase 4.
2. **Concordancia IA–auditor** (≥ 90 % por pregunta): se medirá con la comparación a doble ciego de la Fase 4 y se
   añadirá al panel.

## Notas para quien presente

- Las cifras son de un ejemplo sintético; en el servidor de pruebas, con Gemini, el panel muestra tokens y costes reales.
- El panel se calcula en el momento, sin datos guardados aparte.
- Detalle técnico: decisión 103 en [`docs/decisiones.md`](../../../decisiones.md).

# Cambios 5 · #15 Reformulaciones aprobadas en la entrevista

**Fecha:** 10 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente:** #15 · Reformulaciones aprobadas por F+f y texto oficial de P1 (decisión 108)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

El cuadro de F+f «Pregunta oficial / Formulación IA» traía una segunda columna, «Observaciones de Explicación IA», con
**otra forma de hacer cada pregunta**. Ahora esa reformulación forma parte del cuestionario y **la IA la usa cuando tiene
que volver a preguntar**: la persona oye la misma pregunta con otras palabras, sin que cambie su sentido. También se ha
actualizado el **texto oficial de P1** según el cuadro.

Las capturas se hicieron **en local**, con la **IA simulada** (no Gemini) y **datos sintéticos**. La IA simulada usa los
textos por defecto aprobados; con Gemini, la frase de enlace varía según lo que diga la persona, pero la pregunta se
repite con la misma reformulación.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Cada pregunta del cuestionario guarda su reformulación aprobada | Los textos que usa la IA están aprobados por F+f y se pueden revisar | 01 |
| P1 con el texto oficial revisado | Coincide con el cuadro de F+f | 01, 02 |
| Ante una respuesta ambigua, la IA vuelve a preguntar con la reformulación | La persona entiende mejor qué se le pregunta | 03 |
| Ante «¿qué es…?», explica con el texto aprobado y pregunta con la reformulación | La explicación y la nueva pregunta salen de textos aprobados | 04 |
| La pregunta abierta (P10) se plantea directamente con su reformulación | Una invitación más natural a comentar | 05 |

Preguntas con reformulación: **P1, P3.1, P3.2, P3.3, P4, P8, P9 y P10**.

---

## 01 · El cuestionario con sus reformulaciones

![Cuestionario con reformulaciones](img/01-cuestionario-con-reformulaciones.png)

En **Configuración → Cuestionarios**, cada pregunta muestra el texto oficial, la frase que propone las respuestas, la
**explicación para la IA** y la **reformulación aprobada** («la IA la usa al volver a preguntar»).

**P1** tiene ya el texto oficial del cuadro: «¿Conoce o ha oído hablar de la existencia del Modelo efr de gestión de la
conciliación en la organización?». Su reformulación cambia «en la organización» por «en su entidad». **P3.1** se
reformula como «¿Sabe quién es la persona responsable de la gestión del modelo efr (mánager efr) en su entidad?».

## 02 · P1 en el móvil

![P1 con el texto oficial](img/02-movil-p1-texto-oficial.png)

La entrevista empieza con el **texto oficial** de P1, seguido de la frase que propone las respuestas («Puede responder
que sí, que no o que no lo sabe»).

## 03 · Respuesta ambigua: se vuelve a preguntar con la reformulación

![P1, repregunta con la reformulación](img/03-movil-p1-repregunta-con-reformulacion.png)

La persona responde «depende». La IA no puede clasificarlo, así que pide concretar y **vuelve a preguntar con la
reformulación aprobada**: «¿Conoce o ha oído hablar de la existencia del Modelo efr de gestión de la conciliación en su
entidad?». Sigue habiendo como máximo dos repreguntas por pregunta.

## 04 · «¿Qué es…?»: explicación aprobada y reformulación

![P3.1, explicación y reformulación](img/04-movil-p3-1-explicacion-y-reformulacion.png)

En P3.1 la persona pregunta «¿Qué es un mánager efr?». La IA responde **solo con la explicación aprobada** («El Mánager
efr es la persona de su organización que coordina el Modelo efr…») y añade «Sabiendo esto:» seguido de la reformulación.

## 05 · P10 con su reformulación

![P10 con su reformulación](img/05-movil-p10-con-su-reformulacion.png)

P10 es una pregunta abierta y opcional, sin repreguntas. Por eso se plantea **directamente con su reformulación**:
«¿Quiere añadir algún comentario sobre la conciliación en su entidad?». La persona puede escribir o pulsar «No tengo
comentarios».

---

## Reglas

- La reformulación **no cambia lo que se pregunta**: resultados, Excel e informe siguen usando el texto oficial.
- La IA la recibe como texto aprobado. La guarda que revisa cada repregunta la admite (también sus cifras) y, si rechaza
  lo que escribe la IA, usa el texto por defecto, que también pregunta con la reformulación.
- **Solo la usan las auditorías que se abran a partir de ahora.** Las ya abiertas conservan el cuestionario con el que
  empezaron.
- Las reformulaciones en inglés, portugués y francés son **borradores de Bumii**, pendientes de aprobación.

## Qué necesitamos de la Fundación

1. **Revisar las reformulaciones** tal como aparecen en Configuración → Cuestionarios (captura 01).
2. **Decir si quiere reformulación para las demás preguntas** (P2, P5, P6, P7, P7.1 y P11 a P15). Hoy repiten el texto
   oficial.
3. **Aprobar las traducciones** de las reformulaciones.

## Notas para quien presente

- En el servidor de pruebas, con Gemini, se puede repetir el recorrido respondiendo «depende» o «¿qué es…?».
- Detalle técnico: decisión 108 en [`docs/decisiones.md`](../../decisiones.md).

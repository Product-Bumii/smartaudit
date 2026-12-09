# Cambios 5 · #6 Síntesis con IA (sección 7.3)

**Fecha:** 9 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente de la Fase 3:** #6 · Síntesis IA con edición, versiones y aprobación (decisión 102)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

La IA redacta un primer borrador de la **síntesis cualitativa** (sección 7.3 del informe) a partir de las tablas ya
calculadas y de los comentarios anonimizados. El borrador queda **«pendiente de contraste»**: el auditor lo lee, lo
corrige y lo aprueba. La plataforma guarda el texto original de la IA, cada versión que guarda el auditor y la
aprobación.

Las capturas se hicieron **en local**, con la **IA simulada** (no Gemini) y **datos sintéticos**: una auditoría de
renovación con excelencia y Bienestar, con 8 entrevistas completadas. **El texto de las capturas es mecánico** porque lo
escribe la IA simulada, que repite la opción más frecuente de cada pregunta; con Gemini el texto es una redacción en
párrafos.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Nuevo acceso «Síntesis (7.3)» en la ficha y en los resultados | Está donde el auditor trabaja | 01 |
| **No deja generar** la síntesis mientras haya respuestas pendientes de revisión | La síntesis se escribe sobre resultados definitivos | 02 |
| La IA redacta **solo con las tablas calculadas y los comentarios anonimizados** | La IA no ve respuestas individuales, demográficos ni datos personales | 03, 04 |
| El borrador queda **«pendiente de contraste»** hasta que el auditor lo aprueba | El auditor tiene siempre la última palabra | 04 |
| Avisa si el texto contiene **cifras que no están en las tablas** | Los porcentajes del informe no se pueden inventar ni retocar | 05 |
| Guarda el original de la IA, cada versión y quién aprobó y cuándo | Trazabilidad completa del texto del informe | 06, 07 |
| Si las tablas cambian después, la síntesis queda **desactualizada** y no se puede aprobar | El texto nunca contradice las tablas | 08 |

---

## 01 · Acceso a la síntesis

![Acceso a la síntesis](img/01-ficha-boton-sintesis.png)

La sección «Resultados y revisión» de la ficha de la auditoría tiene un cuarto acceso, **«Síntesis (7.3)»**. También se
llega desde la pantalla de resultados. Lo tienen el auditor responsable y la Fundación; el coordinador, no.

## 02 · Bloqueada mientras haya respuestas por revisar

![Síntesis bloqueada](img/02-sintesis-bloqueada-por-revision.png)

Si queda alguna respuesta pendiente de revisión, el botón **«Generar síntesis con IA»** está desactivado y un aviso
lleva a la cola de revisión. Así la síntesis se escribe siempre sobre resultados cerrados.

## 03 · Lista para generar

![Síntesis sin generar](img/03-sintesis-sin-generar.png)

Con la revisión terminada, el auditor puede generar el borrador. Si la auditoría sigue en curso, un aviso recuerda que
la síntesis quedará desactualizada si se completan más entrevistas.

## 04 · Borrador generado, pendiente de contraste

![Síntesis generada](img/04-sintesis-generada-pendiente-de-contraste.png)

La IA devuelve el borrador, que se muestra en un cuadro de texto editable con la etiqueta **«Pendiente de contraste»**.
Arriba a la derecha: versión, fecha, modelo de IA usado y número de comentarios que ha leído.

Qué recibe la IA: el contexto de la auditoría (norma, tipo, excelencia, Bienestar), las tablas ya calculadas con n y
porcentajes, y los comentarios **anonimizados**. Qué no recibe: respuestas por persona, demográficos, correos, códigos ni
el texto original de los comentarios. Las instrucciones le piden escribir en español, en 4 a 6 párrafos, y usar solo
cifras de las tablas.

## 05 · Aviso de cifras que no están en las tablas

![Cifra que no está en las tablas](img/05-sintesis-cifra-que-no-esta-en-las-tablas.png)

Cuando se genera o se guarda un texto, la plataforma comprueba cada cifra que contiene. En el ejemplo, el auditor ha
añadido «Un 45 % de la plantilla…», y **45** no aparece en ninguna tabla: la plataforma lo señala para que lo revise. Es
un aviso, no un bloqueo, porque el texto puede contener cifras legítimas (un año, por ejemplo).

## 06 · Síntesis aprobada

![Síntesis aprobada](img/06-sintesis-aprobada.png)

El auditor corrige el texto («Varias personas piden…»), guarda una versión y pulsa **«Aprobar síntesis»**. La etiqueta
pasa a **«Aprobada»**, con quién la aprobó y cuándo. Si después se edita, la aprobación se retira y hay que volver a
aprobar.

## 07 · Versiones

![Versiones](img/07-sintesis-versiones.png)

**«Versiones»** despliega el historial: el **texto original de la IA** y cada versión guardada por el auditor, con fecha y
autor. Nada se sobrescribe.

## 08 · Síntesis desactualizada

![Síntesis desactualizada](img/08-sintesis-desactualizada.png)

Si después de escribir la síntesis cambian las tablas (por ejemplo, el auditor cambia una decisión de la revisión, o se
completa otra entrevista), la plataforma lo detecta y avisa: **«Las tablas han cambiado desde que se escribió esta
síntesis»**. Mientras no se vuelva a generar, no se puede aprobar.

---

## Reglas

- La síntesis **no se genera** con respuestas pendientes de revisión ni sin entrevistas completadas.
- Cada generación es una versión nueva; la anterior se conserva.
- La plataforma recuerda con qué tablas se escribió cada síntesis; si cambian, queda desactualizada.
- Los porcentajes del informe salen de las tablas, no de la síntesis.
- Cuando el informe esté generado (bloque siguiente), la síntesis ya no se puede cambiar.
- Cada generación, edición y aprobación queda en el registro de actividad.

## Qué necesitamos de la Fundación

1. **Ejemplos de síntesis 7.3** de informes reales (anonimizados), para ajustar el tono y la extensión del borrador.
2. **Confirmar quién aprueba:** hoy, el auditor responsable (o la Fundación). ¿Debe aprobarla alguien más?

## Notas para quien presente

- El texto de las capturas lo escribió la IA simulada; para la demo con Gemini, mejor generarla en el servidor de
  pruebas.
- La comprobación de cifras y el control de versiones están cubiertos por pruebas automáticas.
- Detalle técnico: decisión 102 en [`docs/decisiones.md`](../../../decisiones.md).

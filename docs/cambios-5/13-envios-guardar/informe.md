# Cambios 5 · #13 Nada se envía sin «Guardar», y reenvío de invitaciones

**Fecha:** 10 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente:** #13 · Envíos bajo confirmación del auditor y «Reenviar invitaciones» (decisión 107)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

Antes, al cargar la muestra, la auditoría quedaba programada y las invitaciones salían solas el día de comienzo. Si el
auditor se equivocaba de archivo, los correos salían igual. Ahora **no se envía nada hasta que el auditor revisa los
envíos y pulsa «Guardar»**. Además, con la auditoría en curso puede **reenviar la invitación** a quien aún no ha
respondido.

Las capturas se hicieron **en local** con **datos sintéticos**: una muestra de 5 personas (3 con correo y 2 con código en
papel), a la que después se añaden 2 más.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Aviso arriba de la ficha mientras los envíos no están confirmados | El auditor no olvida el último paso | 01 |
| Sección «Envíos a los participantes» con el resumen y la vista previa de la invitación | El auditor ve a quién, cuándo y qué se enviará antes de confirmarlo | 02 |
| «Guardar» programa la auditoría; editarla o cambiar la muestra lo anula | Ningún cambio sale sin que el auditor lo haya visto | 03 |
| Las personas añadidas en curso también esperan a «Guardar» | Un archivo equivocado no genera correos | 04 |
| «Reenviar invitaciones» a quien la recibió y no ha completado, con historial | Sustituye a reenviar a mano; queda constancia | 05 |

---

## 01 · Aviso de envíos pendientes

![Aviso de envíos pendientes](img/01-aviso-pendiente-de-guardar.png)

Con la muestra cargada, la ficha dice: «Los envíos están pendientes de tu confirmación: la auditoría no se abrirá ni
saldrán invitaciones hasta que pulses “Guardar”», con un enlace que lleva a la sección de envíos.

## 02 · Resumen y vista previa

![Resumen y vista previa de los envíos](img/02-envios-resumen-y-vista-previa.png)

La sección **«Envíos a los participantes»**, al final de la configuración, resume lo que se programará:

- **Invitación por correo a 3 personas** el día de comienzo a las 9:00, hora de la organización. Si esa fecha ya ha
  pasado, «en cuanto guardes».
- **2 personas sin correo:** hay que entregarles en papel su código de acceso (la lista se descarga en la sección de la
  muestra).
- **Recordatorios**, solo a quien no haya completado, en los días hábiles 4 y 8.
- **Fecha de cierre** e **idioma** del correo.

Debajo, la **vista previa de la invitación** con el texto en uso (el de Configuración → Correos,
[#12](../12-textos-de-correos/informe.md)) y el nombre de la organización. Al final, **«Guardar»**: «Nada se envía sin
este paso».

Al pulsar «Guardar», el navegador pide confirmación: «Se enviará la invitación a 3 personas el jue, 10 dic 2026, 09:00…
¿Confirmas?». (Esta ventana del navegador no sale en las capturas.)

## 03 · Guardado: la auditoría queda programada

![Auditoría programada](img/03-guardado-auditoria-programada.png)

Tras guardar, el aviso de arriba cambia a «Auditoría programada: se abrirá sola el jue, 10 dic 2026, 09:00 GMT-5 y
saldrán las invitaciones. Hasta entonces puedes editarla y reemplazar la muestra». La sección de envíos muestra
«Guardado · confirmado por … · fecha».

**Si el auditor edita la auditoría o reemplaza la muestra, el «Guardar» se anula** y hay que volver a revisar y guardar.

## 04 · Personas añadidas con la auditoría en curso

![Personas añadidas pendientes](img/04-personas-anadidas-pendientes.png)

Con la auditoría ya abierta, el auditor ha añadido 2 personas (1 con correo y 1 con código). Esas personas **no reciben
nada** hasta un nuevo «Guardar»: «Hay personas añadidas que aún no han recibido nada. Revisa los envíos y pulsa
“Guardar” al final para programarlos». Las que ya estaban no se ven afectadas.

## 05 · Reenviar invitaciones

![Reenviar invitaciones](img/05-reenviar-invitaciones.png)

Con la auditoría en curso y el plazo abierto, **«Reenviar invitaciones»** vuelve a enviar la invitación, **con el mismo
enlace**, a las personas que la recibieron y aún no han completado la entrevista (aquí, 4). Pide confirmación, sale en
el minuto siguiente y queda en el historial: «Reenvío 1 por …: 4 de 4 enviados · fecha».

---

## Qué necesitamos de la Fundación

1. **Validar el flujo**: revisar → «Guardar» → se abre sola el día de comienzo.
2. Decir si el **reenvío** debe tener algún límite (por ejemplo, uno al día). Hoy no lo tiene, además de los
   recordatorios automáticos de los días 4 y 8.

## Notas para quien presente

- El orden natural es 01 → 02 → 03, y después 04 y 05 con la auditoría ya en curso.
- La ventana de confirmación del navegador se puede enseñar en directo en el servidor de pruebas.
- Detalle técnico: decisión 107 en [`docs/decisiones.md`](../../decisiones.md).

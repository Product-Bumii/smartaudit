# Cambios 5 · #12 Textos de los correos editables

**Fecha:** 10 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente:** #12 · Textos de los correos en Configuración → Correos (decisión 106)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

Los superadministradores (Bumii y Fundación) pueden **cambiar el texto de los correos** que envía la plataforma, en cada
idioma, sin programar ni redesplegar: enlace de acceso, cuenta creada, invitación y recordatorio. Ven el resultado mientras
escriben, se pueden enviar una prueba, y cada cambio queda guardado como una versión que se puede recuperar.

Las capturas se hicieron **en local** con **datos sintéticos**. La organización de la vista previa es un ejemplo.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Editor de asunto, título, párrafos y texto del botón, por correo y por idioma | La Fundación ajusta el tono y el contenido sin depender de Bumii | 01, 02 |
| Vista previa con datos de ejemplo mientras se escribe | Se ve el correo tal como lo recibirá la persona | 02 |
| Datos que se rellenan solos (organización, fecha de cierre…) como botones | No hay que escribir códigos a mano | 02 |
| No deja guardar si falta un dato obligatorio | Ningún correo sale sin la fecha de cierre o sin la organización | 03 |
| Versiones, prueba del borrador y «restaurar el texto original» | Se puede probar, deshacer y saber quién cambió qué | 04 |

---

## 01 · El editor

![Editor de la invitación](img/01-editor-invitacion.png)

Arriba se elige el correo (**Enlace de acceso, Cuenta creada, Invitación, Recordatorio**) y el idioma (**es, en, pt,
fr**). La etiqueta «Texto original» indica que todavía no se ha cambiado. A la izquierda, el texto; a la derecha, la
vista previa.

El **botón con el enlace** es un párrafo fijo: se puede mover y cambiar su texto, pero no quitar. Los párrafos se añaden,
se quitan y se reordenan con las flechas.

## 02 · Editar y ver el resultado

![Texto editado con vista previa](img/02-texto-editado-con-vista-previa.png)

Aquí se ha cambiado el asunto y el primer párrafo. El dato **{{organization}}** se ha insertado con su botón («Datos que
se rellenan al enviar»): queda donde está el cursor. En la vista previa ya aparece el nombre de la organización de
ejemplo («Buenos días, equipo de Andina Servicios SAS:»). Mientras no se guarda, los envíos siguen usando el texto
anterior («Hay cambios sin guardar»).

## 03 · Un dato obligatorio no se puede quitar

![Falta un dato obligatorio](img/03-falta-un-dato-obligatorio.png)

Se ha quitado del último párrafo la fecha de cierre (**{{closes}}**). La plataforma avisa: «Antes de guardar, corrige:
Falta {{closes}}: es obligatorio en este correo», y el botón «Guardar» queda desactivado.

Cada correo tiene sus datos obligatorios, marcados con un asterisco:

| Correo | Datos obligatorios |
|---|---|
| Invitación y recordatorio | organización y fecha de cierre |
| Enlace de acceso | minutos que dura el enlace |
| Cuenta creada | perfil |

## 04 · Versión guardada, prueba e historial

![Versión guardada y prueba](img/04-version-guardada-y-prueba.png)

Al guardar, la etiqueta pasa a **«Editado · versión 1 por … · fecha»** y el idioma lleva un punto (•) para indicar que
está personalizado. Debajo:

- **Enviar prueba:** manda el borrador a una dirección, con «[Prueba]» en el asunto, aunque no esté guardado.
- **Historial:** cada versión con fecha, autor y asunto. «Cargar en el editor» recupera una versión anterior.
- **Restaurar el texto original:** vuelve al texto de la plataforma (también queda en el historial).

---

## Reglas

- Lo que se escribe se muestra tal cual: el texto nunca se interpreta como código.
- Hay límites de longitud, y no se admiten datos en el título ni en el botón.
- Cada cambio queda en el historial y en el registro de actividad.
- Los cambios se aplican a los **siguientes envíos**. La sección de envíos de cada auditoría
  ([#13](../13-envios-guardar/informe.md)) muestra la invitación con el texto en uso.

## Qué necesitamos de la Fundación

1. **Revisar los textos actuales** de los cuatro correos en español y decir si quiere cambiar algo.
2. **Aprobar las versiones en inglés, portugués y francés**, que hoy son borradores de Bumii.

## Notas para quien presente

- Se puede cambiar una palabra en directo y enseñar cómo cambia la vista previa, sin guardar.
- Detalle técnico: decisión 106 en [`docs/decisiones.md`](../../decisiones.md).

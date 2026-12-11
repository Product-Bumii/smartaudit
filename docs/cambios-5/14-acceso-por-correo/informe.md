# Cambios 5 · #14 El acceso llega solo por correo

**Fecha:** 10 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente:** #14 · Servidor de pruebas sin enlaces en pantalla y superadministradores con su correo real
(decisión 107; retira de staging el «ver enlace» temporal de la decisión 98)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

Mientras no había correo real, el servidor de pruebas mostraba en pantalla el enlace de acceso y, en el avance de cada
auditoría, un botón «ver enlace» para entrar como cada participante. Ahora que el correo funciona
([#11](../11-correo-smtp/informe.md)), **esos atajos están apagados**: el enlace de acceso y las invitaciones llegan
solo por correo, como en producción.

Las capturas se hicieron **en local**, mostrando las pantallas como se ven en el servidor de pruebas. Las direcciones son
ficticias.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Al pedir acceso solo dice «te hemos enviado un enlace» | Solo entra quien tiene acceso a ese correo, igual que en producción | 01 |
| El enlace llega en un correo con el texto editable | El texto se cambia en Configuración → Correos | 02 |
| El avance de la auditoría ya no tiene la columna «ver enlace» | El auditor no puede entrar como un participante | 03 |
| Los dos superadministradores usan su correo real | Reciben su enlace de acceso como el resto de usuarios | — |

---

## 01 · Inicio de sesión

![Enlace enviado](img/01-acceso-enlace-enviado.png)

La persona escribe su correo y pulsa «Enviar enlace». La pantalla confirma el envío y **no muestra ningún enlace**. El
enlace es de un solo uso y caduca a los 15 minutos.

## 02 · El correo con el enlace

![Correo con el enlace de acceso](img/02-correo-enlace-de-acceso.png)

Vista previa del correo «Tu enlace de acceso a SmartAudit efr», tal como sale de Configuración → Correos. Indica que el
enlace es de un solo uso y cuánto dura, y pide ignorar el correo a quien no lo haya pedido.

## 03 · Avance sin «ver enlace»

![Avance sin enlace en pantalla](img/03-avance-sin-enlace-en-pantalla.png)

El **estado por persona** muestra la fila del archivo, el acceso (correo o código en papel), el estado, cuándo se envió
la invitación y los recordatorios. **Ya no tiene la columna «ver enlace»**. Las personas se identifican solo por su fila
del archivo; nunca por su correo.

En esta auditoría se añadieron personas con un segundo archivo ([#13](../13-envios-guardar/informe.md)), por eso se
repiten los números 2 y 3: cada número es la fila dentro de su archivo.

---

## Superadministradores con su correo real

Los dos superadministradores del servidor de pruebas (Fundación y Bumii) tienen ya **su correo real**, en lugar de las
direcciones de ejemplo. Para cambiar el correo de un usuario existente hay una herramienta de servidor que vuelve a cifrar
la dirección y deja constancia del cambio sin guardar los correos en el registro. Por privacidad, este documento no
incluye esas direcciones.

## Qué necesitamos de la Fundación

1. **Comprobar que recibe el enlace de acceso** en su correo real y que puede entrar al servidor de pruebas.

## Notas para quien presente

- Para enseñar en directo el inicio de sesión, conviene tener abierto el correo de quien presenta.
- Detalle técnico: decisión 107 en [`docs/decisiones.md`](../../decisiones.md) (y la 98, que en el servidor de pruebas
  queda apagada).

# Cambios 5 · #11 Correo real por Google Workspace

**Fecha:** 10 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente:** #11 · Envío por SMTP de Google Workspace y correo de prueba (decisión 105)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

La plataforma ya **envía correos de verdad**: enlaces de acceso, avisos de cuenta creada, invitaciones y recordatorios.
Salen desde la cuenta **info@bumii.ai** de Google Workspace. Los superadministradores ven qué servidor y qué cuenta se
usan, y pueden enviarse un **correo de prueba** para comprobar que todo funciona.

Las capturas se hicieron **en local**, mostrando la configuración tal como está en el servidor de pruebas
(https://efr-staging.bumii.ai). La dirección de prueba es ficticia.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Envía todos los correos por el SMTP de Google Workspace, con la cuenta info@bumii.ai | Los correos salen de una cuenta real de Bumii, no de un servidor de pruebas | 01, 02 |
| Muestra el servidor y la cuenta en Configuración → Ajustes, nunca la contraseña | Se puede comprobar la configuración sin entrar al servidor | 02 |
| Envía un correo de prueba a la dirección que se indique | Se sabe en un minuto si el correo funciona; si falla, se ve el error | 03 |

---

## 01 · Ajustes

![Ajustes](img/01-ajustes.png)

La pestaña **Ajustes** de Configuración reúne el nombre y la dirección del remitente, las normas disponibles y el
porcentaje del máximo de entrevistas ([#10](../10-maximo-entrevistas/informe.md)). Debajo está la tarjeta **«Correo»**.
La configuración técnica (proveedor y umbrales de la IA) solo la ve el superadministrador de Bumii.

## 02 · La tarjeta «Correo»

![Tarjeta de correo](img/02-tarjeta-correo.png)

«Este servidor envía por SMTP a través de smtp.gmail.com con la cuenta info@bumii.ai.» Debajo, un aviso: con Google
Workspace, el remitente tiene que ser la cuenta SMTP o un alias suyo; si no, Google pone la de la cuenta. Por eso todos
los correos usan el remitente de los ajustes (por defecto, info@bumii.ai).

## 03 · Correo de prueba

![Correo de prueba enviado](img/03-correo-de-prueba-enviado.png)

Se escribe una dirección y se pulsa **«Enviar prueba»**. Si sale bien: «Correo enviado. Revisa la bandeja de entrada (y
el correo no deseado).» Si falla, se muestra el error que devuelve Google (por ejemplo, una contraseña incorrecta). Cada
prueba queda registrada, sin guardar la dirección de destino.

---

## Cómo está montado

- **Nodemailer**, actualizado a la versión 10 (la anterior tenía avisos de seguridad), con tiempos máximos de espera.
- La **contraseña de aplicación** de Google está solo en el servidor, nunca en el repositorio ni en la pantalla.
- En el servidor de pruebas **no se envía a direcciones de prueba** (`.example`, `.test`…), que son las de los datos
  sintéticos: constan como enviados, pero no salen, para no generar rebotes.
- Google Workspace permite unos 2.000 correos al día: la plataforma respeta un tope diario configurable y reintenta, con
  esperas crecientes, los envíos que fallan.

## Qué necesitamos de la Fundación

1. **Remitente definitivo:** hoy es info@bumii.ai. Si la Fundación prefiere un dominio propio, basta con cambiar el ajuste
   y configurar ese dominio (es una de las decisiones pendientes del proyecto).

## Notas para quien presente

- En directo, se puede enviar un correo de prueba a la dirección de quien asiste a la presentación.
- Detalle técnico: decisión 105 en [`docs/decisiones.md`](../../decisiones.md).

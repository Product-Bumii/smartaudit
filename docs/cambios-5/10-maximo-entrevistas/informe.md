# Cambios 5 · #10 Máximo de entrevistas: mínimo + 50 %

**Fecha:** 10 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente:** #10 · Máximo de entrevistas completadas (decisión 100, petición de F+f del 2 de diciembre)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

Al crear o editar una auditoría, el auditor puede subir el **máximo de entrevistas completadas** por encima del mínimo de
la tabla, pero **como mucho un 50 % más**. Al alcanzar el máximo, la auditoría se cierra sola. El 50 % no está escrito en
el código: es un **ajuste** que los superadministradores pueden cambiar.

Las capturas se hicieron **en local** con **datos sintéticos**: una organización ficticia con 120 personas en el alcance.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Calcula el máximo permitido (mínimo + 50 %, redondeando hacia abajo) y lo muestra junto al campo | El auditor sabe hasta dónde puede llegar antes de guardar | 01 |
| Impide guardar un máximo por encima del límite, con un mensaje que explica el cálculo | Ninguna auditoría pide más entrevistas de las acordadas con F+f | 02 |
| El porcentaje es un ajuste de Configuración → Ajustes | Se cambia sin programar ni redesplegar | 03 |

---

## 01 · El formulario muestra el rango permitido

![Formulario con el máximo permitido](img/01-formulario-maximo-permitido.png)

Con **120 personas** en el alcance, la tabla de mínimos exige **20** entrevistas completadas (tramo 91–150). El máximo
puede ir **de 20 a 30**: 20 + 50 % = 30. El panel de la derecha, «Cálculo automático», muestra a la vez el mínimo, el
máximo elegido y el rango («Permitido: entre 20 y 30»). Bajo el campo se recuerda el tope («máximo 30»).

Si el campo se deja vacío, el máximo es el mínimo. El máximo tampoco puede superar la población total.

## 02 · Por encima del límite no se puede guardar

![Máximo por encima del límite](img/02-maximo-por-encima-del-limite.png)

Con un máximo de **31**, el formulario muestra «El máximo no puede superar 30 entrevistas: el mínimo (20) más un 50 %» y
el panel deja de mostrar la cifra. La API aplica la misma regla, así que tampoco se puede saltar desde fuera de la
pantalla.

Cuando la cuenta no da un número entero se redondea **hacia abajo**, para no pasar nunca del 50 %: con un mínimo de 25,
el máximo es 37.

## 03 · El porcentaje es un ajuste

![Ajuste del porcentaje](img/03-ajuste-porcentaje-sobre-el-minimo.png)

En **Configuración → Ajustes**, los superadministradores ven «Máximo de entrevistas: % sobre el mínimo», con 50 % por
defecto y un ejemplo del efecto (con mínimo 30, máximo 45). El cambio se aplica a las auditorías que se creen o editen
después y queda registrado.

---

## Reglas

- Se valida **al crear o editar** la auditoría. Las auditorías ya creadas conservan su máximo.
- El cierre no cambia: la auditoría pasa a «finalizada» al alcanzar el máximo o al terminar el plazo (si no se amplía).
- El máximo **no depende de la muestra cargada**: se pueden añadir personas con la auditoría en curso, y la ficha avisa
  si el máximo supera la muestra.

## Qué necesitamos de la Fundación

1. **Confirmar el 50 %** y el redondeo hacia abajo.

## Notas para quien presente

- Conviene enseñar primero la captura 01 y escribir un número mayor en directo (captura 02).
- La fecha del campo «Comienzo de las entrevistas» sale con el formato del navegador de las capturas (mes/día/año);
  el panel de la derecha la muestra en español (jue, 10 dic 2026).
- Detalle técnico: decisión 100 en [`docs/decisiones.md`](../../decisiones.md).

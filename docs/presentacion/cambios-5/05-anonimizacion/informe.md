# Cambios 5 · #5 Anonimización de comentarios

**Fecha:** 9 de diciembre de 2026
**Para:** Fundación Másfamilia (F+f) y equipo Bumii
**Componente de la Fase 3:** #5 · Anonimización de comentarios (decisión 101)
**Capturas:** [`img/`](img/) · índice de Cambios 5: [README](../README.md)

En las preguntas abiertas (P10, P14 y P15) las personas a veces escriben nombres, teléfonos o correos. Antes de que esos
comentarios se usen en la síntesis o en el Excel, la plataforma los **anonimiza**: sustituye cada dato personal por un
marcador como `[nombre]` o `[teléfono]`. El auditor ve el resultado, puede consultar el original y puede corregirlo.

Las capturas se hicieron **en local**, con la **IA simulada** (no Gemini) y **datos sintéticos**. Los comentarios con
nombres, teléfono y correo se escribieron a propósito para mostrar la anonimización; las personas no existen.

---

## En una página

| Qué hace la plataforma | Por qué importa | Capturas |
|---|---|---|
| Anonimiza cada comentario al completarse la entrevista, sin que el auditor tenga que hacer nada | La síntesis y el Excel nunca usan el texto con datos personales | 01, 02 |
| Primero aplica **reglas fijas** (correos, teléfonos, documentos, nombres tras «me llamo», «mi jefe»…) y después la IA | Lo seguro lo hace el código; la IA solo afina | 02 |
| La IA **solo puede quitar o sustituir** palabras por marcadores; si cambia el sentido, se descarta su versión | La IA no puede reescribir lo que dijo la persona | 02 |
| El auditor ve el original si lo necesita | Puede comprobar que no se ha perdido nada | 03 |
| El auditor puede **corregir** cada comentario; su corrección no se vuelve a sobrescribir | La última palabra es del auditor | 04, 05 |

---

## 01 · Barra de anonimización

![Barra de anonimización](img/01-barra-anonimizacion.png)

En la pantalla de respuestas individuales, sobre los comentarios abiertos, una barra explica cómo se anonimizan y
muestra el estado: aquí **«Todos anonimizados»**. Si alguno quedara pendiente (por ejemplo, si la IA no respondió), el
auditor puede lanzar **«Anonimizar pendientes»** o **«Volver a anonimizar todo»**. Las correcciones del auditor nunca se
pisan.

## 02 · Comentarios anonimizados

![Comentarios P10 anonimizados](img/02-comentarios-p10-anonimizados.png)

Cada comentario se muestra ya anonimizado, con los marcadores resaltados, y una etiqueta que indica quién lo anonimizó:
**reglas**, **IA** o **corregido por el auditor**. Los comentarios siguen sin datos demográficos y en orden aleatorio.

Ejemplos del set sintético:

| Lo que escribió la persona | Lo que se usa en el informe |
|---|---|
| Me llamo Laura Martín y mi jefe Pedro Gómez… mi móvil es 600 123 456. | Me llamo [nombre] y mi jefe [nombre]… mi móvil es [teléfono]. |
| La Sra. Ruiz de Recursos Humanos nos explicó muy bien el catálogo… | La Sra. [nombre] de Recursos Humanos nos explicó muy bien el catálogo… |
| Escribidme a jorge.perez@andina.example si queréis más detalles… | Escribidme a [correo] si queréis más detalles… |

Fíjese en el segundo: se quita el nombre, pero se conserva «de Recursos Humanos», que es un área y no identifica por sí
sola.

Los marcadores posibles son `[nombre]`, `[correo]`, `[enlace]`, `[teléfono]`, `[documento]`, `[código]` y
`[dato personal]`.

## 03 · Ver el texto original

![Comentario con original](img/03-comentario-con-original.png)

Debajo de cada comentario, **«Ver el texto original»** despliega lo que escribió la persona. Solo lo ven el auditor
responsable y la Fundación, y cada acceso a las respuestas individuales queda registrado. El original **no sale nunca**
de la plataforma: ni en el Excel, ni en la síntesis, ni hacia la IA que redacta la síntesis.

## 04 · Corregir un comentario

![Corregir comentario](img/04-corregir-comentario.png)

Si a la anonimización se le escapa algo, o quita algo de más, el auditor pulsa **«Corregir»** y edita el texto. En el
ejemplo, la plataforma ya había quitado el nombre («Mi compañera [nombre]»), y el auditor decide quitar también «Mi
compañera», porque en un equipo pequeño podría ayudar a saber de quién se habla.

## 05 · Comentario corregido

![Comentario corregido](img/05-comentario-corregido.png)

El comentario queda marcado como **«Corregido por el auditor»**. A partir de ese momento ni las reglas ni la IA vuelven a
tocarlo, y es el texto que se usa en la síntesis y en el Excel.

---

## Cómo funciona, en tres pasos

1. **Reglas fijas** (código, siempre igual): correos, enlaces, teléfonos, documentos de identidad, códigos y nombres que
   siguen a «me llamo», «mi jefe/a», «mi compañero/a», «Sr./Sra.», «Don/Doña»…
2. **IA**: revisa el resultado de las reglas y puede sustituir más fragmentos por marcadores. Una guarda en código
   comprueba que **solo ha quitado o sustituido palabras**, sin añadir nada, y que conserva al menos el 40 % del texto. Si
   no, se descarta su versión y se queda la de las reglas. Sobre la versión de la IA se vuelven a aplicar las reglas.
3. **Auditor**: puede corregir cualquier comentario, y su corrección es definitiva.

A la IA solo se le envía el comentario, sin correo, código ni datos demográficos.

## Qué necesitamos de la Fundación

1. **Confirmar el criterio:** ¿se deben quitar también nombres de centros, departamentos o cargos únicos (por ejemplo,
   «la directora de la planta norte»)? Hoy se conservan.
2. **Confirmar los marcadores:** ¿preferís un único `[dato personal]` para todo, o los distintos tipos?

## Notas para quien presente

- Con la IA simulada, el paso 2 aplica las mismas reglas (por eso las etiquetas dicen «Anonimizado por IA»); con
  Gemini, en el servidor de pruebas, también detecta datos que las reglas no reconocen.
- Las reglas y la guarda están cubiertas por pruebas automáticas.
- Detalle técnico: decisión 101 en [`docs/decisiones.md`](../../../decisiones.md).

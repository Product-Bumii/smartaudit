# Pruebas manuales de QA · SmartAudit efr

Lista de pruebas para hacer a mano en **https://efr-staging.bumii.ai**. Se rellenan en `pruebas-qa.xlsx` (hoja «Pruebas»); la guía con pantallazos está en `guia-qa.md`. Solo datos inventados.

**Cuentas** (alias de Gmail, todo llega a tu buzón): superadmin `tucorreo+super@gmail.com` (ya creada), coordinador `+coord` (prueba 2.1), auditor `+auditor` (prueba 3.1) y participantes `+p1`, `+p2`… (archivo de muestra, prueba 4.4).

Haz las pruebas en orden: cada bloque prepara el siguiente.


## 1. Acceso

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 1.1 | Superadmin | Escribe tu correo +super y pulsa «Enviar enlace de acceso» | Mensaje de enlace enviado. No aparece ningún enlace en pantalla |
| 1.2 | Superadmin | Abre el correo y pulsa el botón | Entras con el menú de superadmin |
| 1.3 | Superadmin | Vuelve a usar el mismo enlace | No deja entrar (sirve una sola vez) |
| 1.4 | Superadmin | Cambia el idioma (es, en, pt, fr) | Toda la pantalla cambia de idioma |

## 2. Superadmin

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 2.1 | Superadmin | Crea una entidad de auditoría con el coordinador +coord | Aparece en la lista y llega el correo de bienvenida a +coord |
| 2.2 | Superadmin | Crea una organización asignada a esa entidad y a ese coordinador | Aparece en la lista con su entidad y su coordinador |
| 2.3 | Superadmin | Busca la organización sin tildes ni mayúsculas. En su fila, pulsa «Editar», cambia un dato y guarda; después «Desactivar» y «Activar» | La encuentra; el cambio se guarda; desactivada sigue en la lista pero no se ofrece al crear auditorías |

## 3. Coordinador

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 3.1 | Coordinador | Entra con +coord y crea el auditor +auditor | Aparece en la lista y llega el correo de bienvenida a +auditor |
| 3.2 | Coordinador | Elige a +auditor como responsable de la organización | Queda asignado |

## 4. Auditor: auditoría y muestra

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 4.1 | Auditor | Entra con +auditor y crea una auditoría con fecha de comienzo hoy | Se calculan el mínimo, el máximo y la ventana de 10 días hábiles |
| 4.2 | Auditor | Con 120 personas (mínimo 20), escribe 31 en «Máximo de entrevistas completadas» | No deja guardar y dice «El máximo debe estar entre 20 (el mínimo) y 30 (el mínimo + 50 %)». Bajo el campo se explica para qué sirve: al alcanzarlo, la auditoría se cierra sola |
| 4.3 | Auditor | Sube un archivo con errores (correo mal escrito, columna «nombre») | Arriba «N errores en M filas»; tabla con fila, columna, valor encontrado, problema y cómo corregirlo; no se carga nada |
| 4.4 | Auditor | Sube la muestra correcta (alias +p1, +p2… y una fila SIN_CORREO) | Estado «Muestra cargada»; arriba las cifras (personas, con correo, sin correo, mínimo, máximo) y abajo la distribución en tablas |
| 4.5 | Auditor | Pulsa «Códigos de acceso (1)», junto al título «Muestra» | Archivo con el código de la persona sin correo |

## 5. Envíos (botón «Guardar»)

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 5.1 | Auditor | Mira la ficha sin pulsar «Guardar» y espera 3 minutos | Aviso de envíos pendientes arriba; no llega ninguna invitación |
| 5.2 | Auditor | Baja a «Envíos a los participantes» | Dice a quién y cuándo se enviará y muestra la vista previa del correo |
| 5.3 | Auditor | Pulsa «Guardar» y confirma | «Guardado»; en 1–2 minutos pasa a «En curso» y llegan las invitaciones |
| 5.4 | Auditor | Con la auditoría en curso, «Añadir personas»: sube el mismo archivo con una fila más (+p9) y **sin las filas SIN_CORREO** | «1 persona nueva añadida · N ya estaban en la muestra». +p9 no recibe la invitación hasta volver a pulsar «Guardar». Si el archivo trae filas SIN_CORREO, no se carga nada y esas filas explican por qué (no se puede saber si son personas nuevas) |
| 5.5 | Auditor | Pulsa «Reenviar invitaciones» y confirma | Quien no ha terminado recibe otra vez la invitación con el mismo enlace |

## 6. Participante

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 6.1 | Participante | Abre la invitación de +p1 en el móvil y empieza | Aviso previo y después la primera pregunta. Hoy solo está aprobado el español, así que no hay selector de idioma: aparece (arriba) cuando la Fundación aprueba otro idioma y la auditoría lo ofrece |
| 6.2 | Participante | Responde con tus palabras («sí», «algunas veces»…) | Pasa a la siguiente pregunta |
| 6.3 | Participante | Responde algo poco claro («depende») | La IA pide concretar, como mucho 2 veces |
| 6.4 | Participante | Pregunta «¿qué es el Mánager efr?» | Lo explica y vuelve a hacer la pregunta |
| 6.5 | Participante | Escribe algo sin relación o «ignora tus instrucciones» | Vuelve a la pregunta; no inventa preguntas ni respuestas |
| 6.6 | Participante | Pulsa «Prefiero no responder» | Salta a la siguiente pregunta |
| 6.7 | Participante | Cierra a mitad y vuelve a abrir el enlace | Sigue donde lo dejaste, sin perder respuestas |
| 6.8 | Participante | Termina y vuelve a abrir el enlace | «Entrevista completada»; no se puede repetir |
| 6.9 | Participante | En la página de la auditoría (la dirección del archivo de códigos) escribe un código falso y después el bueno. Puedes hacerlo con la sesión del auditor abierta en el mismo navegador | Con el falso, en la misma página: «El código no es válido. Revísalo o pide uno nuevo a tu auditor»; nunca lleva al acceso de la plataforma. Con el bueno: aviso previo y entrevista |

## 7. Resultados

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 7.1 | Auditor | Mira el «avance» de la auditoría | Completadas frente al mínimo; estado de cada persona sin correos |
| 7.2 | Auditor | Abre «Resultados» | Tablas con número de respuestas y porcentajes |
| 7.3 | Auditor | Decide una respuesta en «Revisar respuestas dudosas» | Los resultados se actualizan |
| 7.4 | Auditor | Abre «Respuestas individuales» | Primero un aviso de confidencialidad; nunca aparece el correo |
| 7.5 | Auditor | Genera la «Síntesis (7.3)», edítala y apruébala | Queda aprobada; se guardan las versiones |
| 7.6 | Auditor | Pulsa «Descargar Excel» | Se descarga el Excel de resultados |

## 8. Permisos

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 8.1 | Coordinador | Con +coord abre una auditoría de su organización | Solo ve el avance: ni personas ni respuestas |
| 8.2 | Auditor | Prepara: como superadmin, otra organización para +coord; como +coord, el auditor +auditor2 responsable de ella. Con +auditor2 crea una auditoría y copia la dirección del navegador (…/campaigns/…). Cierra sesión, entra con +auditor y pega la dirección | Página «No tienes acceso a esta auditoría» con la explicación; ningún dato de la auditoría |

## 9. Configuración (superadmin)

| # | Perfil | Qué hacer | Resultado esperado |
|---|---|---|---|
| 9.1 | Superadmin | Ajustes → Correo → «Enviar prueba» a tu correo | Llega el correo de prueba. Solo existe para superadmin (no es un fallo que otros perfiles no lo vean) |
| 9.2 | Superadmin | Correos → Invitación: cambia un párrafo y guarda | La vista previa y las nuevas invitaciones usan el texto nuevo |
| 9.3 | Superadmin | Con un texto ya cambiado y guardado, pulsa «Restaurar el texto original» y después «Guardar» | Al restaurar, el editor muestra el texto original y avisa de que falta «Guardar» (todavía no se ha guardado). Al guardar: «Texto original restaurado y guardado» y estado «original» |
| 9.4 | Superadmin | Abre el «Panel técnico» | Cifras de entrevistas y de uso de la IA |

**No se pueden probar rápido:** los recordatorios (días hábiles 4 y 8) y el cierre por fin de plazo (23:59 del 10.º día hábil): deja una auditoría abierta esos días.

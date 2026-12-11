# Guía para QA · SmartAudit efr

Guía rápida para moverte por la plataforma mientras haces las pruebas. Las pruebas en sí están en
`pruebas-qa.xlsx` (y en `pruebas-manuales.md`).

- **Dirección:** https://efr-staging.bumii.ai
- **Datos:** solo inventados. Nunca uses datos de personas reales.

## 1. Qué es

SmartAudit efr hace por escrito, con ayuda de una IA, las entrevistas a la plantilla de las empresas que se certifican
con el modelo efr. Hay cuatro perfiles:

| Perfil | Qué hace |
|---|---|
| **Superadmin** | Crea las entidades de auditoría (con su coordinador) y las organizaciones; configura la plataforma |
| **Coordinador** | Crea los auditores de su entidad y asigna uno a cada organización |
| **Auditor** | Crea la auditoría, sube la muestra de personas, confirma los envíos y revisa los resultados |
| **Participante** | Responde la entrevista desde el correo (o con un código en papel). No tiene cuenta |

## 2. Tus cuentas

Todo llega a tu buzón de Gmail gracias a los **alias con «+»**: lo que va a `tucorreo+algo@gmail.com` llega a
`tucorreo@gmail.com`.

| Perfil | Correo | Cómo se consigue |
|---|---|---|
| Superadmin | `tucorreo+super@gmail.com` | **Ya está creada** |
| Coordinador | `tucorreo+coord@gmail.com` | La creas tú como superadmin, al crear la entidad (paso 4) |
| Auditor | `tucorreo+auditor@gmail.com` | La creas como coordinador (paso 5) |
| Participantes | `tucorreo+p1@gmail.com`, `+p2`… | Las pones en el archivo de muestra (paso 6) |

Para cambiar de perfil: **Cerrar sesión** y entra con el otro alias.

## 3. Entrar

1. Escribe el correo y pulsa **«Enviar enlace de acceso»**.
2. Abre el correo de `info@bumii.ai` (mira en spam si no llega) y pulsa el botón. El enlace sirve una vez y caduca en
   15 minutos.

![Acceso](img/01-acceso.png)
![Enlace enviado](img/02-acceso-enlace-enviado.png)

## 4. Como superadmin

**Crear la entidad y su coordinador:** menú «Entidades de auditoría» → «nueva entidad de auditoría». Escribe un nombre
(por ejemplo «Entidad QA») y el correo del coordinador (`+coord`). Le llegará un correo de bienvenida.

![Nueva entidad](img/03-superadmin-nueva-entidad.png)

**Crear la organización** (la empresa auditada): menú «Organizaciones» → «nueva organización». Elige país, zona
horaria, idioma, la entidad y el coordinador. En la lista, cada fila tiene **«Editar»** (nombre, país, zona horaria,
idioma, entidad y coordinador) y **«Desactivar»**: la organización deja de ofrecerse para nuevas auditorías y conserva
su histórico (no se borra). Solo cambia de entidad si no tiene auditorías abiertas.

![Nueva organización](img/04-superadmin-nueva-organizacion.png)

**Configuración:** «Correos» para cambiar el texto de los correos (con vista previa y envío de prueba) y «Ajustes» para
el remitente y un correo de prueba. El correo de prueba **solo existe para superadmin**: no es un fallo que otros
perfiles no lo vean. «Restaurar el texto original» solo lo carga en el editor: no se guarda hasta pulsar «Guardar».

![Textos de los correos](img/05-superadmin-textos-correos.png)
![Ajustes del correo](img/06-superadmin-ajustes-correo.png)

**Panel técnico:** cifras de las entrevistas y del uso de la IA.

![Panel técnico](img/24-superadmin-panel-tecnico.png)

## 5. Como coordinador

Menú «Auditores» → escribe el correo del auditor (`+auditor`) y «añadir». Después, en «Organizaciones», elige el
auditor responsable de cada organización (también puedes elegirte a ti).

![Auditores](img/08-coordinador-auditores.png)
![Organizaciones del coordinador](img/07-coordinador-organizaciones.png)

## 6. Como auditor

**Crear la auditoría:** en «Organizaciones», «nueva auditoría». Rellena la población total y la fecha de comienzo
(**hoy**, para que se abra enseguida). El mínimo, el máximo y la ventana se calculan solos.

**El máximo de entrevistas completadas:** al alcanzarlo, la auditoría se cierra sola. Por defecto es el mínimo y se
puede subir **hasta el mínimo + 50 %**, sin pasar de la población total (decisión 100 de la Fundación). Ejemplo: con 120
personas el mínimo es 20 y el máximo puede ir de 20 a 30; si escribes 31, la pantalla dice «El máximo debe estar entre
20 (el mínimo) y 30 (el mínimo + 50 %)».

![Nueva auditoría](img/09-auditor-nueva-auditoria.png)

**Subir la muestra:** descarga la plantilla, rellénala y súbela. Ejemplo de archivo CSV:

```csv
correo,sexo,tramo_edad,centro_trabajo,tipo_puesto
tucorreo+p1@gmail.com,Mujer,<30,Sede central,Técnico/a
tucorreo+p2@gmail.com,Hombre,30-40,Sede central,Administrativo/a
tucorreo+p3@gmail.com,Mujer,41-50,Planta norte,Técnico/a
SIN_CORREO,No indica,>60,Sede central,Administrativo/a
```

Si el archivo tiene errores, no se carga nada. Arriba se resume («6 errores en 6 filas») y debajo una tabla dice la
fila, la columna, el valor encontrado, el problema y cómo corregirlo:

![Muestra con errores](img/10-auditor-muestra-con-errores.png)
![Muestra cargada](img/12-auditor-muestra-cargada.png)

Con la muestra cargada, las cifras clave están arriba de la ficha (personas, con correo, sin correo, mínimo y máximo).
Junto al título «Muestra» están las acciones: reemplazar la muestra (o «Añadir personas» si ya está en curso) y
«Códigos de acceso» para las personas sin correo.

**Confirmar los envíos («Guardar»):** con la muestra cargada **no se envía nada todavía**. Arriba aparece un aviso y,
al final de la página, la sección «Envíos a los participantes» muestra a quién y cuándo se enviará, con la vista
previa del correo. Pulsa **«Guardar»** y confirma. A partir de ahí, la auditoría se abre sola a la hora prevista (en
1–2 minutos si la fecha es hoy) y salen las invitaciones.

![Aviso de envíos pendientes](img/11-auditor-muestra-cargada-aviso.png)
![Envíos pendientes y botón Guardar](img/13-envios-pendientes-guardar.png)

**Añadir personas con la auditoría en curso:** «Añadir personas» y sube el archivo. Puede ser el mismo archivo con las
personas nuevas añadidas: las que ya están (por su correo) se ignoran y la ficha dice «1 persona nueva añadida · 8 ya
estaban en la muestra». Las personas **sin correo** no se pueden reconocer, así que si el archivo repite personas y trae
filas `SIN_CORREO` no se carga nada: súbelas en un archivo aparte, solo con las nuevas. Las personas añadidas no reciben
nada hasta volver a pulsar «Guardar».

**Reenviar invitaciones:** con la auditoría en curso, en la misma sección. Se reenvían solo a quien no ha terminado.

![Reenviar invitaciones](img/18-envios-reenviar.png)

## 7. Como participante

Abre la invitación que llega a `+p1` (mejor desde el **móvil**). Verás un aviso previo y el idioma; después la
entrevista: **se responde escribiendo**, con tus palabras. Si algo no se entiende, puedes preguntar. El botón
«Prefiero no responder» salta la pregunta.

**Idioma:** solo se ofrecen los idiomas que la Fundación ha aprobado en el cuestionario y que la auditoría tiene
marcados. Hoy solo está aprobado el español, así que **no aparece selector de idioma**. Cuando haya más de uno, sale
arriba y cambia a la vez el aviso previo y la entrevista.

<img src="img/14-participante-aviso-previo.png" width="300" alt="Aviso previo"> <img src="img/15-participante-entrevista.png" width="300" alt="Entrevista">

Las personas **sin correo** entran con un **código en papel**: el auditor lo descarga en la muestra («Códigos
de acceso») y la persona lo escribe en la página de la auditoría. Con un código falso se queda en la misma página con
el mensaje «El código no es válido. Revísalo o pide uno nuevo a tu auditor»; tras varios intentos fallidos se bloquea
un rato.

<img src="img/16-participante-codigo-en-papel.png" width="300" alt="Código en papel">

## 8. Resultados (auditor)

**Avance:** completadas frente al mínimo y estado de cada persona (sin correos).

![Avance](img/17-auditor-avance.png)

**Resultados**, **revisión de respuestas dudosas** (decide tú lo que la IA no entendió), **respuestas individuales**
(con aviso de confidencialidad) y **síntesis 7.3** generada por la IA, que puedes editar y aprobar. El Excel se descarga
desde «Resultados».

![Resultados](img/19-auditor-resultados.png)
![Revisión](img/20-auditor-revision.png)
![Aviso de confidencialidad](img/21-auditor-aviso-confidencialidad.png)
![Respuestas individuales](img/22-auditor-respuestas-individuales.png)
![Síntesis](img/23-auditor-sintesis.png)

**Auditoría ajena (prueba 8.2):** como superadmin crea otra organización para `+coord`; como `+coord` crea el auditor
`+auditor2` y hazlo responsable de ella. Con `+auditor2` crea una auditoría y copia la dirección del navegador
(`…/campaigns/…`). Cierra sesión, entra con `+auditor` y pega la dirección: debe salir «No tienes acceso a esta
auditoría», sin ningún dato.

## 9. Si algo falla

Anótalo en la hoja «Pruebas» del Excel (estado ❌) con:

- qué hiciste;
- qué esperabas y qué pasó;
- una captura de pantalla;
- con qué perfil estabas.

**Problemas habituales:**

- **No llega el correo:** mira en spam. Los correos de prueba como `@ejemplo.example` no se envían nunca.
- **«Demasiados intentos»:** espera unos minutos antes de pedir otro enlace.
- **La auditoría no se abre:** ¿pulsaste «Guardar» en «Envíos a los participantes»?

# DepiControl · Interfaz original de Replit + conexión Google Sheets

Esta versión reutiliza la interfaz original que generó Replit y reemplaza la capa de datos por una conexión hacia:

Netlify → Netlify Function → Google Apps Script → Google Sheets

## Qué se conservó

- Diseño original estilo Replit.
- React + Vite.
- Tailwind/shadcn.
- Páginas:
  - Panel
  - Jornadas
  - Agenda
  - Reagendar
  - Clientas

## Qué se cambió

- Se eliminó la dependencia `@workspace/api-client-react`.
- Se creó `src/services/api-client.ts`.
- Ese archivo adapta los datos de Google Sheets al formato que esperaba la interfaz de Replit.
- Se agregó `netlify/functions/api.js` como proxy.
- Se agregó `AppsScript_API_Gateway.gs` para pegar en Apps Script.
- Se limpió la configuración de Replit para poder subir a Netlify.

## Paso 1: Apps Script

En tu proyecto de Google Apps Script actual, pegá el archivo:

`AppsScript_API_Gateway.gs`

junto con tu `Code.gs` actual.

Luego:

1. Guardar.
2. Implementar > Administrar implementaciones.
3. Crear nueva versión.
4. Copiar la URL `/exec`.

## Paso 2: Netlify

Subí este proyecto a Netlify.

Configuración:

- Build command: `npm run build`
- Publish directory: `dist`

Variable de entorno obligatoria:

`APPS_SCRIPT_URL`

con la URL `/exec` de Apps Script.

Ejemplo:

`https://script.google.com/macros/s/XXXXX/exec`

## Importante

No subas el ZIP gigante original de Replit. Este paquete ya está limpiado.

## Flujo de conexión

Frontend React:
`src/services/api-client.ts`

llama a:

`/.netlify/functions/api`

La función de Netlify llama a Apps Script.

Apps Script ejecuta las funciones de tu `Code.gs` y guarda en Google Sheets.

## Notas

Esta versión usa IDs numéricos internos para que la interfaz de Replit siga funcionando, pero por detrás los traduce a los IDs reales de Google Sheets:

- `ID_Jornada`
- `ID_Turno`
- `ID_Clienta`


## V2 lógica completa

Esta versión retoma la lógica definida en el `Index.html` original de Apps Script, pero mantiene la interfaz ReplitUI:

- Jornadas:
  - crear jornada con observaciones;
  - cambiar fecha;
  - modo `solo_fecha`;
  - modo `marcar_reagendar`;
  - cancelar jornada.

- Agenda:
  - filtrar por estados principales;
  - agendar clienta existente;
  - crear clienta desde el modal de agendar;
  - cargar zonas del turno;
  - cargar observaciones;
  - enviar WhatsApp con mensaje completo;
  - marcar recordatorio enviado;
  - confirmar;
  - asistir;
  - cancelar;
  - reagendar;
  - liberar turno;
  - marcar "No puede este mes".

- Próxima sesión:
  - al marcar asistió se abre el flujo para elegir próxima sesión;
  - usa `getOpcionesProximaSesion` de Apps Script;
  - respeta la lógica de mes siguiente y mes posterior.

- Clientas:
  - crear con nombre completo, nombre de mensaje, teléfono, zonas, estado y observaciones;
  - editar clienta;
  - ver historial;
  - WhatsApp directo.

- Reagendar:
  - WhatsApp;
  - elegir nuevo turno;
  - pasar al siguiente mes.

- Rendimiento:
  - cache local por 45 segundos;
  - evita llamadas duplicadas a Google Sheets;
  - no recarga toda la base después de cada acción simple.

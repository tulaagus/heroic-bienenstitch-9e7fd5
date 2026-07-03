/**
 * DepiControl API Gateway for Netlify
 *
 * Agregar este archivo al mismo proyecto Apps Script donde ya está Code.gs.
 * No reemplaza Code.gs.
 *
 * Importante:
 * - Code.gs puede conservar su doGet() para la versión vieja de Apps Script.
 * - Este archivo solo agrega doPost() para que Netlify pueda llamar por API.
 */

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData && e.postData.contents ? e.postData.contents : '{}');
    const action = payload.action;
    const args = Array.isArray(payload.args) ? payload.args : [];

    const allowed = {
      getInitialData: getInitialData,
      crearJornada: crearJornada,
      cambiarFechaJornada: cambiarFechaJornada,
      setJornadaEstado: setJornadaEstado,
      crearClienta: crearClienta,
      actualizarClienta: actualizarClienta,
      asignarClientaATurno: asignarClientaATurno,
      liberarTurno: liberarTurno,
      setTurnoEstado: setTurnoEstado,
      getOpcionesProximaSesion: getOpcionesProximaSesion,
      agendarProximaSesion: agendarProximaSesion,
      buildWhatsappMessage: buildWhatsappMessage
    };

    if (!action || !allowed[action]) {
      throw new Error('Acción no permitida o inexistente: ' + action);
    }

    const result = allowed[action].apply(null, args);
    return apiJson_({ ok: true, result: result });
  } catch (err) {
    return apiJson_({
      ok: false,
      error: err && err.message ? err.message : String(err),
      stack: err && err.stack ? err.stack : ''
    });
  }
}

function apiJson_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

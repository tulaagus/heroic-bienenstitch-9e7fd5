/**
 * DepiControl API Gateway for Netlify
 *
 * Pegá este archivo en tu proyecto de Apps Script junto al Code.gs actual.
 * Permite que Netlify llame acciones mediante POST:
 * { "action": "getInitialData", "args": [] }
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

function doGet(e) {
  const action = e && e.parameter && e.parameter.action ? e.parameter.action : 'health';

  if (action === 'health') {
    return apiJson_({
      ok: true,
      app: 'DepiControl API',
      time: new Date().toISOString()
    });
  }

  if (action === 'getInitialData') {
    try {
      return apiJson_({ ok: true, result: getInitialData() });
    } catch (err) {
      return apiJson_({ ok: false, error: err.message || String(err) });
    }
  }

  return apiJson_({ ok: false, error: 'Usar POST para acciones. GET solo soporta health y getInitialData.' });
}

function apiJson_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

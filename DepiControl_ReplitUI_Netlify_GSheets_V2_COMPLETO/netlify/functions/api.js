exports.handler = async function handler(event) {
  const appsScriptUrl = process.env.APPS_SCRIPT_URL;

  if (!appsScriptUrl) {
    return json(500, {
      ok: false,
      error: "Falta configurar APPS_SCRIPT_URL en Netlify."
    });
  }

  if (event.httpMethod !== "POST") {
    return json(405, { ok: false, error: "Método no permitido. Usar POST." });
  }

  try {
    const payload = JSON.parse(event.body || "{}");

    if (!payload.action) {
      return json(400, { ok: false, error: "Falta action." });
    }

    const response = await fetch(appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow"
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return json(502, {
        ok: false,
        error: "Apps Script no devolvió JSON válido.",
        details: text.slice(0, 500)
      });
    }

    return json(response.ok ? 200 : response.status, data);
  } catch (error) {
    return json(500, { ok: false, error: error.message || String(error) });
  }
};

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(body)
  };
}

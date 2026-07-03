import { useMutation, useQuery } from "@tanstack/react-query";

const API_URL = "/.netlify/functions/api";
const CACHE_TTL_MS = 45_000;

type RawData = {
  jornadas: any[];
  turnos: any[];
  clientas: any[];
  mensajes?: any[];
  config?: any;
};

let cache: RawData | null = null;
let lastFetchAt = 0;
let inFlightDataRequest: Promise<RawData> | null = null;

let maps = {
  jornadas: new Map<number, string>(),
  turnos: new Map<number, string>(),
  clientas: new Map<number, string>(),
};

const fastQueryDefaults = {
  staleTime: CACHE_TTL_MS,
  gcTime: 5 * 60_000,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: 1,
};

async function call(action: string, args: any[] = []) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 25_000);

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, args }),
      signal: controller.signal,
    });

    const text = await res.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(text || "Respuesta inválida del servidor.");
    }

    if (!res.ok || data.ok === false) {
      throw new Error(data.error || "Error de API.");
    }

    return data.result ?? data;
  } catch (error: any) {
    if (error?.name === "AbortError") {
      throw new Error("La conexión tardó demasiado. Probá nuevamente.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function getData(force = false): Promise<RawData> {
  const now = Date.now();

  if (!force && cache && now - lastFetchAt < CACHE_TTL_MS) {
    return cache;
  }

  if (!force && inFlightDataRequest) {
    return inFlightDataRequest;
  }

  inFlightDataRequest = call("getInitialData")
    .then((data) => {
      cache = data;
      normalizeCache();
      rebuildMaps();
      lastFetchAt = Date.now();
      return cache!;
    })
    .finally(() => {
      inFlightDataRequest = null;
    });

  return inFlightDataRequest;
}

function invalidateCache() {
  cache = null;
  lastFetchAt = 0;
  inFlightDataRequest = null;
}

function normalizeCache() {
  cache = {
    jornadas: Array.isArray(cache?.jornadas) ? cache!.jornadas : [],
    turnos: Array.isArray(cache?.turnos) ? cache!.turnos : [],
    clientas: Array.isArray(cache?.clientas) ? cache!.clientas : [],
    mensajes: Array.isArray(cache?.mensajes) ? cache!.mensajes : [],
    config: cache?.config || {},
  };
}

async function ensureData() {
  if (!cache) await getData();
  return cache!;
}

function rebuildMaps() {
  maps = {
    jornadas: new Map<number, string>(),
    turnos: new Map<number, string>(),
    clientas: new Map<number, string>(),
  };

  cache!.jornadas.forEach((j, i) => maps.jornadas.set(i + 1, j.ID_Jornada));
  cache!.turnos.forEach((t, i) => maps.turnos.set(i + 1, t.ID_Turno));
  cache!.clientas.forEach((c, i) => maps.clientas.set(i + 1, c.ID_Clienta));
}

function reverseMap(map: Map<number, string>, value: string) {
  for (const [k, v] of map.entries()) if (v === value) return k;
  return undefined;
}

function jornadaOriginal(id: number) {
  return maps.jornadas.get(Number(id));
}

function turnoOriginal(id: number) {
  return maps.turnos.get(Number(id));
}

function clientaOriginal(id: number) {
  return maps.clientas.get(Number(id));
}

function toUiEstado(estado: string) {
  const v = String(estado || "").trim();

  if (v === "Libre") return "libre";
  if (v === "Recordatorio enviado") return "recordatorio_enviado";
  if (v === "Confirmó") return "confirmado";
  if (v === "Asistió") return "asistio";
  if (v === "Canceló") return "cancelado";
  if (v === "No puede este mes") return "no_puede_mes";
  if (v === "Pasar al siguiente mes") return "pasar_siguiente_mes";
  if (v.includes("Reagendar")) return "reagendar";

  return "agendado";
}

function toSheetEstado(estado: string) {
  const v = String(estado || "").trim();

  if (v === "libre") return "Libre";
  if (v === "confirmado") return "Confirmó";
  if (v === "asistio") return "Asistió";
  if (v === "cancelado" || v === "cancelo") return "Canceló";
  if (v === "reagendar") return "Reagendar";
  if (v === "no_puede_mes") return "No puede este mes";
  if (v === "pasar_siguiente_mes") return "Pasar al siguiente mes";
  if (v === "recordatorio_enviado") return "Recordatorio enviado";
  if (v === "agendado") return "Pendiente confirmar";

  return estado;
}

function addMinutes(time: string, minutes: number) {
  const [h, m] = String(time || "00:00").split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return "";
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function getClientByOriginal(id: string) {
  return cache!.clientas.find(c => c.ID_Clienta === id);
}

function getJornadaByOriginal(id: string) {
  return cache!.jornadas.find(j => j.ID_Jornada === id);
}

function getTurnoByOriginal(id: string) {
  return cache!.turnos.find(t => t.ID_Turno === id);
}

function mapJornada(j: any, index: number) {
  const id = index + 1;
  const turnos = cache!.turnos.filter(t => t.ID_Jornada === j.ID_Jornada);
  const ocupados = turnos.filter(t => t.ID_Clienta).length;
  const libres = turnos.filter(t => (t.Estado_Turno || "") === "Libre" || !t.ID_Clienta).length;
  const pendientes = turnos.filter(t => ["Pendiente confirmar", "Recordatorio enviado"].includes(String(t.Estado_Turno || ""))).length;
  const reagendar = turnos.filter(t => ["Reagendar", "Reagendar por cambio de máquina", "Canceló", "No puede este mes", "Pasar al siguiente mes"].includes(String(t.Estado_Turno || ""))).length;

  return {
    id,
    fecha: j.Fecha,
    inicio: j.Inicio || "08:00",
    fin: j.Fin || "20:00",
    estado: j.Estado_Jornada || "Confirmada",
    observaciones: j.Observaciones || "",
    totalTurnos: turnos.length || Number(j.Capacidad_Turnos || 24),
    ocupados,
    libres,
    pendientes,
    reagendar,
    _originalId: j.ID_Jornada,
  };
}

function mapTurno(t: any, index: number) {
  const id = index + 1;
  const jornada = getJornadaByOriginal(t.ID_Jornada);
  const clienta = getClientByOriginal(t.ID_Clienta);
  const clientaId = t.ID_Clienta ? reverseMap(maps.clientas, t.ID_Clienta) : undefined;

  return {
    id,
    jornadaId: reverseMap(maps.jornadas, t.ID_Jornada),
    fecha: jornada?.Fecha || "",
    horaInicio: t.Hora || "",
    horaFin: addMinutes(t.Hora || "", 30),
    estado: toUiEstado(t.Estado_Turno),
    estadoOriginal: t.Estado_Turno || "",
    clientaId,
    clientaNombre: clienta?.Nombre_Completo || "",
    clientaMensaje: clienta?.Nombre_Mensaje || clienta?.Nombre_Completo || "",
    clientaTelefono: clienta?.Telefono || "",
    zonas: t.Zonas_Turno || clienta?.Zonas_Habituales || "",
    observaciones: t.Observaciones || "",
    _originalId: t.ID_Turno,
    _originalClientaId: t.ID_Clienta,
    _originalJornadaId: t.ID_Jornada,
  };
}

function mapClienta(c: any, index: number) {
  const id = index + 1;
  const historial = cache!.turnos
    .filter(t => t.ID_Clienta === c.ID_Clienta)
    .map(t => {
      const j = getJornadaByOriginal(t.ID_Jornada);
      const turnoIndex = cache!.turnos.findIndex(x => x.ID_Turno === t.ID_Turno);
      return {
        id: turnoIndex + 1,
        fecha: j?.Fecha || "",
        horaInicio: t.Hora || "",
        horaFin: addMinutes(t.Hora || "", 30),
        estado: toUiEstado(t.Estado_Turno),
        estadoOriginal: t.Estado_Turno || "",
        zonas: t.Zonas_Turno || c.Zonas_Habituales || "",
      };
    })
    .sort((a, b) => String(b.fecha + b.horaInicio).localeCompare(String(a.fecha + a.horaInicio)));

  const hoy = new Date().toISOString().slice(0, 10);
  const proxima = [...historial]
    .filter(h => h.fecha >= hoy && h.estado !== "cancelado")
    .sort((a, b) => String(a.fecha + a.horaInicio).localeCompare(String(b.fecha + b.horaInicio)))[0];

  return {
    id,
    nombre: c.Nombre_Completo || "",
    nombreMensaje: c.Nombre_Mensaje || c.Nombre_Completo || "",
    telefono: c.Telefono || "",
    zonasHabituales: c.Zonas_Habituales || "",
    notas: c.Observaciones || "",
    observaciones: c.Observaciones || "",
    estado: c.Estado_Clienta || "Activa",
    proximaSesion: proxima?.fecha || null,
    historial,
    _originalId: c.ID_Clienta,
  };
}

function filterText(value: string, query?: string) {
  if (!query) return true;
  const norm = (s: string) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return norm(value).includes(norm(query));
}

function patchTurnoInCache(turno: any) {
  if (!cache || !turno?.ID_Turno) return;
  const index = cache.turnos.findIndex(t => t.ID_Turno === turno.ID_Turno);
  if (index !== -1) {
    cache.turnos[index] = { ...cache.turnos[index], ...turno };
    lastFetchAt = Date.now();
    rebuildMaps();
  }
}

function patchTurnoLibreInCache(originalTurnoId: string) {
  if (!cache || !originalTurnoId) return;
  const index = cache.turnos.findIndex(t => t.ID_Turno === originalTurnoId);
  if (index !== -1) {
    cache.turnos[index] = {
      ...cache.turnos[index],
      Estado_Turno: "Libre",
      ID_Clienta: "",
      Zonas_Turno: "",
      Observaciones: "",
    };
    lastFetchAt = Date.now();
    rebuildMaps();
  }
}

function defaultWhatsAppMessage(turno: any) {
  const nombre = turno.clientaMensaje || turno.clientaNombre || "";
  return `Buenas tardes, ${nombre} ☺️

Te dejo el recordatorio de tu turno de depilación láser para el día *${formatDateAr(turno.fecha)} a las ${turno.horaInicio} hs*.

Zonas a trabajar: *${turno.zonas || ""}*.

No olvides afeitar bien las zonas a trabajar, traer maquinita de afeitar por las dudas 😅 y traer toalla.

En caso de modificar el horario, avisar con tiempo.

*Recuerda que la cancelación del turno antes de las 48 hs tiene costo del 50%, y dentro de las 24 hs se abona el total del servicio cancelado.*

Te espero ☺️`;
}

function formatDateAr(value: string) {
  if (!value) return "";
  const [y, m, d] = String(value).split("-");
  if (y && m && d) return `${d}/${m}/${y}`;
  return value;
}

export function getListJornadasQueryKey() { return ["jornadas"]; }
export function getGetJornadaQueryKey(id?: number) { return ["jornada", id]; }
export function getListTurnosQueryKey() { return ["turnos"]; }
export function getGetDashboardSummaryQueryKey() { return ["dashboard-summary"]; }
export function getListClientasQueryKey() { return ["clientas"]; }
export function getGetClientaQueryKey(id?: number) { return ["clienta", id]; }
export function getListClientasParaReagendarQueryKey() { return ["clientas-para-reagendar"]; }

export function useListJornadas(_params?: any, options?: any) {
  return useQuery({
    queryKey: getListJornadasQueryKey(),
    queryFn: async () => {
      await getData();
      return cache!.jornadas.map(mapJornada);
    },
    ...fastQueryDefaults,
    ...(options?.query || {}),
  });
}

export function useListTurnos(params?: any, options?: any) {
  return useQuery({
    queryKey: ["turnos", params],
    queryFn: async () => {
      await getData();
      let turnos = cache!.turnos.map(mapTurno);

      if (params?.jornadaId) turnos = turnos.filter(t => t.jornadaId === Number(params.jornadaId));
      if (params?.estado) turnos = turnos.filter(t => t.estado === params.estado);
      if (params?.search) {
        turnos = turnos.filter(t => filterText([t.clientaNombre, t.clientaTelefono, t.horaInicio, t.estado, t.estadoOriginal, t.zonas].join(" "), params.search));
      }

      return turnos;
    },
    ...fastQueryDefaults,
    ...(options?.query || {}),
  });
}

export function useListClientas(params?: any, options?: any) {
  return useQuery({
    queryKey: ["clientas", params],
    queryFn: async () => {
      await getData();
      let clientas = cache!.clientas.map(mapClienta);
      const search = params?.search || (typeof params === "string" ? params : "");
      if (search) clientas = clientas.filter(c => filterText([c.nombre, c.nombreMensaje, c.telefono, c.zonasHabituales, c.notas].join(" "), search));
      return clientas;
    },
    ...fastQueryDefaults,
    ...(options?.query || {}),
  });
}

export function useGetClienta(id: number, options?: any) {
  return useQuery({
    queryKey: getGetClientaQueryKey(id),
    queryFn: async () => {
      await getData();
      const c = cache!.clientas.map(mapClienta).find(x => x.id === Number(id));
      if (!c) throw new Error("Clienta no encontrada");
      return c;
    },
    ...fastQueryDefaults,
    ...(options?.query || {}),
  });
}

export function useGetDashboardSummary() {
  return useQuery({
    queryKey: getGetDashboardSummaryQueryKey(),
    queryFn: async () => {
      await getData();
      const jornadas = cache!.jornadas.map(mapJornada);
      const turnos = cache!.turnos.map(mapTurno);
      const clientas = cache!.clientas.map(mapClienta);
      const today = new Date().toISOString().slice(0, 10);

      return {
        turnosHoy: turnos.filter(t => t.fecha === today && t.estado !== "libre").length,
        turnosPendientesHoy: turnos.filter(t => t.fecha === today && ["agendado"].includes(t.estado)).length,
        pendientesReagenda: turnos.filter(t => ["reagendar", "cancelado", "no_puede_mes", "pasar_siguiente_mes"].includes(t.estado)).length,
        clientasActivas: clientas.filter(c => String(c.estado).toLowerCase() !== "inactiva").length,
        proximasJornadas: jornadas.filter(j => String(j.fecha) >= today && j.estado !== "Cancelada").slice(0, 6),
        turnosPendientesHoyLista: turnos.filter(t => t.fecha === today && t.estado !== "libre").slice(0, 6),
      };
    },
    ...fastQueryDefaults,
  });
}

export function useListClientasParaReagendar() {
  return useQuery({
    queryKey: getListClientasParaReagendarQueryKey(),
    queryFn: async () => {
      await getData();
      return cache!.turnos
        .map(mapTurno)
        .filter(t => ["reagendar", "cancelado", "no_puede_mes", "pasar_siguiente_mes"].includes(t.estado));
    },
    ...fastQueryDefaults,
  });
}

export function useGetOpcionesProximaSesion(turnoId?: number, options?: any) {
  return useQuery({
    queryKey: ["opciones-proxima", turnoId],
    queryFn: async () => {
      await ensureData();

      const originalTurnoId = turnoId ? turnoOriginal(Number(turnoId)) : undefined;
      const turno = originalTurnoId ? getTurnoByOriginal(originalTurnoId) : undefined;
      const jornada = turno ? getJornadaByOriginal(turno.ID_Jornada) : undefined;

      if (turno?.ID_Clienta && jornada?.Fecha) {
        const result = await call("getOpcionesProximaSesion", [turno.ID_Clienta, jornada.Fecha]);
        const opciones = Array.isArray(result?.opciones) ? result.opciones : [];
        return opciones.map((o: any) => {
          const index = cache!.turnos.findIndex(t => t.ID_Turno === o.idTurno);
          return {
            id: index + 1,
            jornadaId: reverseMap(maps.jornadas, o.idJornada),
            fecha: o.fecha,
            horaInicio: o.hora,
            horaFin: addMinutes(o.hora || "", 30),
            _originalId: o.idTurno,
            _originalJornadaId: o.idJornada,
          };
        }).filter((o: any) => o.id > 0);
      }

      return cache!.turnos.map(mapTurno).filter(t => t.estado === "libre");
    },
    ...fastQueryDefaults,
    ...(options?.query || {}),
  });
}

export function useCreateJornada() {
  return useMutation({
    mutationFn: async ({ data }: any) => {
      const result = await call("crearJornada", [data.fecha, data.observaciones || ""]);
      invalidateCache();
      return result;
    },
  });
}

export function useUpdateJornada() {
  return useMutation({
    mutationFn: async ({ id, data }: any) => {
      await ensureData();
      const originalId = jornadaOriginal(Number(id));
      if (!originalId) throw new Error("Jornada no encontrada");

      if (data?.estado) {
        const result = await call("setJornadaEstado", [originalId, data.estado]);
        invalidateCache();
        return result;
      }

      if (data?.fecha) {
        const result = await call("cambiarFechaJornada", [originalId, data.fecha, data.modo || "solo_fecha"]);
        invalidateCache();
        return result;
      }

      return { ok: true };
    },
  });
}

export function useCreateClienta() {
  return useMutation({
    mutationFn: async ({ data }: any) => {
      const payload = {
        nombreCompleto: data.nombre || data.nombreCompleto || "",
        nombreMensaje: data.nombreMensaje || data.nombre || "",
        telefono: data.telefono || "",
        zonasHabituales: data.zonasHabituales || "",
        estado: data.estado || "Activa",
        observaciones: data.notas || data.observaciones || "",
      };
      const result = await call("crearClienta", [payload]);
      invalidateCache();
      await getData(true);

      const created = cache!.clientas
        .map(mapClienta)
        .reverse()
        .find(c => c.telefono === payload.telefono && c.nombre === payload.nombreCompleto);

      return created || {
        id: cache!.clientas.length,
        nombre: payload.nombreCompleto,
        nombreMensaje: payload.nombreMensaje,
        telefono: payload.telefono,
        zonasHabituales: payload.zonasHabituales,
        notas: payload.observaciones,
        _serverResult: result,
      };
    },
  });
}

export function useUpdateClienta() {
  return useMutation({
    mutationFn: async ({ id, data }: any) => {
      await ensureData();
      const originalId = clientaOriginal(id);
      if (!originalId) throw new Error("Clienta no encontrada");

      const current = getClientByOriginal(originalId) || {};
      const payload = {
        idClienta: originalId,
        nombreCompleto: data.nombre || data.nombreCompleto || current.Nombre_Completo || "",
        nombreMensaje: data.nombreMensaje || current.Nombre_Mensaje || data.nombre || current.Nombre_Completo || "",
        telefono: data.telefono || current.Telefono || "",
        zonasHabituales: data.zonasHabituales || current.Zonas_Habituales || "",
        estado: data.estado || current.Estado_Clienta || "Activa",
        observaciones: data.notas || data.observaciones || current.Observaciones || "",
      };

      const result = await call("actualizarClienta", [payload]);
      invalidateCache();
      return result;
    },
  });
}

export function useUpdateTurno() {
  return useMutation({
    mutationFn: async ({ id, data }: any) => {
      await ensureData();

      const originalTurnoId = turnoOriginal(id);
      if (!originalTurnoId) throw new Error("Turno no encontrado");

      const turno = cache!.turnos.find(t => t.ID_Turno === originalTurnoId);
      if (!turno) throw new Error("Turno no encontrado");

      if (data?.estado === "libre" || data?.clientaId === null) {
        const result = await call("liberarTurno", [originalTurnoId]);
        patchTurnoLibreInCache(originalTurnoId);
        return result;
      }

      if (data?.turnoDestinoId) {
        const destOriginalId = turnoOriginal(Number(data.turnoDestinoId));
        if (!destOriginalId) throw new Error("Turno destino no encontrado");
        if (!turno.ID_Clienta) throw new Error("El turno origen no tiene clienta");

        const assigned = await call("asignarClientaATurno", [destOriginalId, turno.ID_Clienta, turno.Zonas_Turno || "", "Reagendado"]);
        await call("liberarTurno", [originalTurnoId]);

        if (assigned?.turno) patchTurnoInCache(assigned.turno);
        patchTurnoLibreInCache(originalTurnoId);

        return { ok: true };
      }

      if (data?.clientaId) {
        const originalClientaId = clientaOriginal(Number(data.clientaId));
        if (!originalClientaId) throw new Error("Clienta no encontrada");

        const zonas = data.zonas || getClientByOriginal(originalClientaId)?.Zonas_Habituales || "";
        const result = await call("asignarClientaATurno", [originalTurnoId, originalClientaId, zonas, data.observaciones || ""]);
        if (result?.turno) patchTurnoInCache(result.turno);
        return result;
      }

      if (data?.estado) {
        const result = await call("setTurnoEstado", [originalTurnoId, toSheetEstado(data.estado)]);
        if (result?.turno) patchTurnoInCache(result.turno);
        return result;
      }

      return { ok: true };
    },
  });
}

export function useAgendarProximaSesion() {
  return useMutation({
    mutationFn: async ({ idTurnoActual, idTurnoNuevo, zonasTurno, observaciones }: any) => {
      await ensureData();

      const actualOriginalId = turnoOriginal(Number(idTurnoActual));
      const nuevoOriginalId = turnoOriginal(Number(idTurnoNuevo));

      if (!actualOriginalId) throw new Error("Turno actual no encontrado");
      if (!nuevoOriginalId) throw new Error("Turno nuevo no encontrado");

      const actual = getTurnoByOriginal(actualOriginalId);
      const result = await call("agendarProximaSesion", [
        actualOriginalId,
        nuevoOriginalId,
        zonasTurno || actual?.Zonas_Turno || "",
        observaciones || "Próxima sesión"
      ]);

      invalidateCache();
      return result;
    },
  });
}

export function buildDefaultWhatsAppMessage(turno: any) {
  return defaultWhatsAppMessage(turno);
}

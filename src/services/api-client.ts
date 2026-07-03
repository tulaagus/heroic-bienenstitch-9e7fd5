import { useMutation, useQuery } from "@tanstack/react-query";

const API_URL = "/.netlify/functions/api";

type RawData = {
  jornadas: any[];
  turnos: any[];
  clientas: any[];
  mensajes?: any[];
  config?: any;
};

let cache: RawData | null = null;
let maps = {
  jornadas: new Map<number, string>(),
  turnos: new Map<number, string>(),
  clientas: new Map<number, string>(),
};

async function call(action: string, args: any[] = []) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, args }),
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
}

async function getData(): Promise<RawData> {
  cache = await call("getInitialData");
  normalizeCache();
  rebuildMaps();
  return cache!;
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
  if (v === "Confirmó") return "confirmado";
  if (v === "Asistió") return "asistio";
  if (v === "Canceló") return "cancelado";
  if (v.includes("Reagendar") || v === "No puede este mes" || v === "Pasar al siguiente mes") return "reagendar";
  return "agendado";
}

function toSheetEstado(estado: string) {
  const v = String(estado || "").trim();
  if (v === "libre") return "Libre";
  if (v === "confirmado") return "Confirmó";
  if (v === "asistio") return "Asistió";
  if (v === "cancelado") return "Canceló";
  if (v === "reagendar") return "Reagendar";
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

function mapJornada(j: any, index: number) {
  const id = index + 1;
  const turnos = cache!.turnos.filter(t => t.ID_Jornada === j.ID_Jornada);
  const ocupados = turnos.filter(t => t.ID_Clienta).length;
  const libres = turnos.filter(t => (t.Estado_Turno || "") === "Libre" || !t.ID_Clienta).length;

  return {
    id,
    fecha: j.Fecha,
    estado: j.Estado_Jornada || "Activa",
    totalTurnos: turnos.length || Number(j.Capacidad_Turnos || 24),
    ocupados,
    libres,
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
    clientaId,
    clientaNombre: clienta?.Nombre_Completo || "",
    clientaTelefono: clienta?.Telefono || "",
    zonas: t.Zonas_Turno || clienta?.Zonas_Habituales || "",
    _originalId: t.ID_Turno,
    _originalClientaId: t.ID_Clienta,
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
        estado: toUiEstado(t.Estado_Turno),
      };
    });

  const hoy = new Date().toISOString().slice(0, 10);
  const proxima = historial
    .filter(h => h.fecha >= hoy)
    .sort((a, b) => String(a.fecha + a.horaInicio).localeCompare(String(b.fecha + b.horaInicio)))[0];

  return {
    id,
    nombre: c.Nombre_Completo || "",
    telefono: c.Telefono || "",
    notas: c.Observaciones || c.Zonas_Habituales || "",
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
        turnos = turnos.filter(t => filterText([t.clientaNombre, t.clientaTelefono, t.horaInicio, t.estado, t.zonas].join(" "), params.search));
      }

      return turnos;
    },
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
      if (search) clientas = clientas.filter(c => filterText([c.nombre, c.telefono, c.notas].join(" "), search));
      return clientas;
    },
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
        pendientesReagenda: turnos.filter(t => t.estado === "reagendar" || t.estado === "cancelado").length,
        clientasActivas: clientas.filter(c => String(c.estado).toLowerCase() !== "inactiva").length,
        proximasJornadas: jornadas.filter(j => String(j.fecha) >= today).slice(0, 6),
        turnosPendientesHoyLista: turnos.filter(t => t.fecha === today && t.estado !== "libre").slice(0, 6),
      };
    },
  });
}

export function useListClientasParaReagendar() {
  return useQuery({
    queryKey: getListClientasParaReagendarQueryKey(),
    queryFn: async () => {
      await getData();
      return cache!.turnos.map(mapTurno).filter(t => t.estado === "reagendar" || t.estado === "cancelado");
    },
  });
}

export function useGetOpcionesProximaSesion(_id?: number, options?: any) {
  return useQuery({
    queryKey: ["opciones-proxima", _id],
    queryFn: async () => {
      await getData();
      return cache!.turnos.map(mapTurno).filter(t => t.estado === "libre");
    },
    ...(options?.query || {}),
  });
}

export function useCreateJornada() {
  return useMutation({
    mutationFn: async ({ data }: any) => {
      const result = await call("crearJornada", [data.fecha, data.observaciones || ""]);
      cache = null;
      return result;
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
      cache = null;
      await getData();

      // Try to return the newly created clienta in the shape expected by the UI.
      const created = cache!.clientas
        .map(mapClienta)
        .reverse()
        .find(c => c.telefono === payload.telefono && c.nombre === payload.nombreCompleto);
      return created || { id: cache!.clientas.length, nombre: payload.nombreCompleto, telefono: payload.telefono };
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
        nombreMensaje: data.nombreMensaje || current.Nombre_Mensaje || data.nombre || "",
        telefono: data.telefono || current.Telefono || "",
        zonasHabituales: data.zonasHabituales || current.Zonas_Habituales || "",
        estado: data.estado || current.Estado_Clienta || "Activa",
        observaciones: data.notas || data.observaciones || current.Observaciones || "",
      };

      const result = await call("actualizarClienta", [payload]);
      cache = null;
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

      // Move/reagendar from one turno to another.
      if (data?.turnoDestinoId) {
        const destOriginalId = turnoOriginal(Number(data.turnoDestinoId));
        if (!destOriginalId) throw new Error("Turno destino no encontrado");
        if (!turno.ID_Clienta) throw new Error("El turno origen no tiene clienta");

        await call("asignarClientaATurno", [destOriginalId, turno.ID_Clienta, turno.Zonas_Turno || "", "Reagendado"]);
        await call("liberarTurno", [originalTurnoId]);
        cache = null;
        return { ok: true };
      }

      // Assign clienta to a free turno.
      if (data?.clientaId) {
        const originalClientaId = clientaOriginal(Number(data.clientaId));
        if (!originalClientaId) throw new Error("Clienta no encontrada");

        const zonas = data.zonas || getClientByOriginal(originalClientaId)?.Zonas_Habituales || "";
        const result = await call("asignarClientaATurno", [originalTurnoId, originalClientaId, zonas, data.observaciones || ""]);
        cache = null;
        return result;
      }

      // Change state only.
      if (data?.estado) {
        const result = await call("setTurnoEstado", [originalTurnoId, toSheetEstado(data.estado)]);
        cache = null;
        return result;
      }

      return { ok: true };
    },
  });
}

import { useState } from "react";
import { 
  useListTurnos, useUpdateTurno, useGetOpcionesProximaSesion, 
  useListJornadas, useListClientas, useCreateClienta,
  getListTurnosQueryKey, getGetDashboardSummaryQueryKey, getListJornadasQueryKey, getGetJornadaQueryKey 
} from "@/services/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { WhatsAppModal } from "@/components/whatsapp-modal";
import { Search, MessageCircle, Calendar as CalendarIcon, Check, X, RotateCcw, UserPlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function Agenda() {
  const [jornadaId, setJornadaId] = useState<string>(() => new URLSearchParams(window.location.search).get("jornada") || "");
  const [estadoFilter, setEstadoFilter] = useState<string>("_all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  
  const { data: jornadas, isLoading: loadingJornadas } = useListJornadas();
  
  // Real api params
  const turnosParams: any = { 
    ...(jornadaId ? { jornadaId: Number(jornadaId) } : {}),
    ...(estadoFilter !== "_all" ? { estado: estadoFilter as any } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {})
  };

  const { data: turnos, isLoading: loadingTurnos } = useListTurnos(turnosParams, {
    query: { enabled: !!jornadaId } as any
  });

  // State for Modals
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waData, setWaData] = useState({ nombre: "", telefono: "", defaultMessage: "" });
  
  const [agendarOpen, setAgendarOpen] = useState(false);
  const [selectedTurnoId, setSelectedTurnoId] = useState<number | null>(null);

  const [proximaSesionOpen, setProximaSesionOpen] = useState(false);
  const [proximaSesionClientaId, setProximaSesionClientaId] = useState<number | null>(null);

  const [reagendarOpen, setReagendarOpen] = useState(false);

  const queryClient = useQueryClient();
  const updateTurno = useUpdateTurno();
  const { toast } = useToast();

  const handleUpdateTurno = (id: number, payload: any, successMessage: string) => {
    updateTurno.mutate(
      { id, data: payload },
      {
        onSuccess: () => {
          toast({ title: successMessage });
          queryClient.invalidateQueries({ queryKey: getListTurnosQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetJornadaQueryKey(Number(jornadaId)) });
          queryClient.invalidateQueries({ queryKey: getListJornadasQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        }
      }
    );
  };

  const openWhatsApp = (turno: any) => {
    setWaData({
      nombre: turno.clientaNombre || "",
      telefono: turno.clientaTelefono || "",
      defaultMessage: `Hola ${turno.clientaNombre}, te escribimos de DepiControl para recordar tu turno el ${turno.fecha} a las ${turno.horaInicio}.`
    });
    setWaModalOpen(true);
  };

  const handleAsistio = (turno: any) => {
    updateTurno.mutate(
      { id: turno.id, data: { estado: "asistio" as any } },
      {
        onSuccess: () => {
          toast({ title: "Marcado como asistió" });
          queryClient.invalidateQueries({ queryKey: getListTurnosQueryKey() });
          setSelectedTurnoId(turno.id);
          setProximaSesionClientaId(turno.clientaId);
          setProximaSesionOpen(true);
        }
      }
    );
  };

  return (
    <div className="flex flex-col h-full bg-secondary/20">
      <div className="p-4 bg-card border-b space-y-4 shrink-0">
        <h2 className="text-2xl font-bold">Agenda Diaria</h2>
        <div className="flex flex-col md:flex-row gap-3">
          <Select value={jornadaId} onValueChange={setJornadaId}>
            <SelectTrigger className="w-full md:w-[250px] bg-background">
              <SelectValue placeholder="Selecciona una jornada" />
            </SelectTrigger>
            <SelectContent>
              {jornadas?.map((j) => (
                <SelectItem key={j.id} value={j.id.toString()}>
                  {format(new Date(j.fecha), "EEEE d 'de' MMMM", { locale: es })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={estadoFilter} onValueChange={setEstadoFilter}>
            <SelectTrigger className="w-full md:w-[180px] bg-background">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Todos los estados</SelectItem>
              <SelectItem value="libre">Libre</SelectItem>
              <SelectItem value="agendado">Agendado</SelectItem>
              <SelectItem value="confirmado">Confirmado</SelectItem>
              <SelectItem value="asistio">Asistió</SelectItem>
            </SelectContent>
          </Select>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar clienta..." 
              className="pl-9 bg-background"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                // simple debounce inline
                setTimeout(() => setDebouncedSearch(e.target.value), 500);
              }}
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-3xl mx-auto space-y-3 pb-20">
          {!jornadaId ? (
            <div className="text-center py-12 text-muted-foreground">
              <CalendarIcon className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>Selecciona una jornada para ver los turnos</p>
            </div>
          ) : loadingTurnos ? (
            [...Array(5)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)
          ) : turnos?.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No hay turnos para estos filtros.
            </div>
          ) : (
            turnos?.map((turno) => (
              <Card key={turno.id} className="rounded-2xl border-none shadow-sm overflow-hidden">
                <CardContent className="p-0">
                  <div className="flex">
                    <div className="w-20 bg-muted/50 p-3 flex flex-col items-center justify-center border-r border-border shrink-0">
                      <span className="font-bold text-lg">{turno.horaInicio}</span>
                      <span className="text-xs text-muted-foreground">{turno.horaFin}</span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-center">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          {turno.clientaNombre ? (
                            <h3 className="font-bold text-foreground">{turno.clientaNombre}</h3>
                          ) : (
                            <h3 className="font-medium text-muted-foreground italic">Turno Libre</h3>
                          )}
                          {turno.clientaTelefono && (
                            <p className="text-sm text-muted-foreground">{turno.clientaTelefono}</p>
                          )}
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide status-${turno.estado}`}>
                          {turno.estado.replace("_", " ")}
                        </span>
                      </div>
                      
                      <div className="flex flex-wrap gap-2 mt-2">
                        {turno.estado === "libre" && (
                          <Button size="sm" onClick={() => { setSelectedTurnoId(turno.id); setAgendarOpen(true); }} className="rounded-full h-8 text-xs">
                            <UserPlus className="w-3 h-3 mr-1" /> Agendar
                          </Button>
                        )}
                        {turno.clientaId && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => openWhatsApp(turno)} className="rounded-full h-8 text-xs border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10">
                              <MessageCircle className="w-3 h-3 mr-1" /> WhatsApp
                            </Button>
                            {(turno.estado === "agendado") && (
                              <Button size="sm" variant="outline" onClick={() => handleUpdateTurno(turno.id, { estado: "confirmado" }, "Turno confirmado")} className="rounded-full h-8 text-xs border-purple-200 text-purple-700 hover:bg-purple-50">
                                <Check className="w-3 h-3 mr-1" /> Confirmo
                              </Button>
                            )}
                            {(turno.estado === "agendado" || turno.estado === "confirmado") && (
                              <>
                                <Button size="sm" variant="outline" onClick={() => handleAsistio(turno)} className="rounded-full h-8 text-xs border-teal-200 text-teal-700 hover:bg-teal-50">
                                  <Check className="w-3 h-3 mr-1" /> Asistió
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => { setSelectedTurnoId(turno.id); setReagendarOpen(true); }} className="rounded-full h-8 text-xs">
                                  <RotateCcw className="w-3 h-3 mr-1" /> Reagendar
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => handleUpdateTurno(turno.id, { estado: "cancelo" }, "Turno cancelado")} className="rounded-full h-8 text-xs border-red-200 text-red-700 hover:bg-red-50">
                                  <X className="w-3 h-3 mr-1" /> Canceló
                                </Button>
                              </>
                            )}
                            {(turno.estado !== "libre" && turno.estado !== "asistio") && (
                              <Button size="sm" variant="ghost" onClick={() => handleUpdateTurno(turno.id, { clientaId: null, estado: "libre" }, "Turno liberado")} className="rounded-full h-8 text-xs text-muted-foreground">
                                Liberar
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      <WhatsAppModal 
        open={waModalOpen} 
        onOpenChange={setWaModalOpen}
        clientaNombre={waData.nombre}
        clientaTelefono={waData.telefono}
        defaultMessage={waData.defaultMessage}
      />

      <AgendarModal 
        open={agendarOpen} 
        onOpenChange={setAgendarOpen} 
        turnoId={selectedTurnoId} 
        onSuccess={() => {
          setAgendarOpen(false);
          queryClient.invalidateQueries({ queryKey: getListTurnosQueryKey() });
        }}
      />

      <ProximaSesionModal
        open={proximaSesionOpen}
        onOpenChange={setProximaSesionOpen}
        turnoId={selectedTurnoId}
        clientaId={proximaSesionClientaId}
        onSuccess={() => {
          setProximaSesionOpen(false);
          toast({ title: "Próxima sesión agendada" });
          queryClient.invalidateQueries({ queryKey: getListTurnosQueryKey() });
        }}
      />
      
      <ReagendarModal
        open={reagendarOpen}
        onOpenChange={setReagendarOpen}
        origenTurnoId={selectedTurnoId}
        onSuccess={() => {
          setReagendarOpen(false);
          toast({ title: "Turno reagendado con éxito" });
          queryClient.invalidateQueries({ queryKey: getListTurnosQueryKey() });
        }}
      />
    </div>
  );
}

function AgendarModal({ open, onOpenChange, turnoId, onSuccess }: any) {
  const [search, setSearch] = useState("");
  const { data: clientas } = useListClientas({ search }, { query: { enabled: open } as any });
  const updateTurno = useUpdateTurno();
  const createClienta = useCreateClienta();
  
  const [newClienta, setNewClienta] = useState({ nombre: "", telefono: "" });
  const [isNew, setIsNew] = useState(false);

  const handleSelect = (clientaId: number) => {
    updateTurno.mutate({ id: turnoId, data: { clientaId, estado: "agendado" as any } }, { onSuccess });
  };

  const handleCreateAndSelect = () => {
    createClienta.mutate({ data: newClienta }, {
      onSuccess: (clienta) => handleSelect(clienta.id)
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agendar Turno</DialogTitle>
        </DialogHeader>
        {!isNew ? (
          <div className="space-y-4 py-4">
            <Input placeholder="Buscar clienta..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="max-h-[200px] overflow-y-auto space-y-2">
              {clientas?.map((c) => (
                <div key={c.id} className="flex justify-between items-center p-2 rounded-lg hover:bg-secondary cursor-pointer" onClick={() => handleSelect(c.id)}>
                  <div>
                    <p className="font-medium">{c.nombre}</p>
                    <p className="text-xs text-muted-foreground">{c.telefono}</p>
                  </div>
                  <Button size="sm" variant="ghost">Seleccionar</Button>
                </div>
              ))}
            </div>
            <Button variant="outline" className="w-full" onClick={() => setIsNew(true)}>
              <UserPlus className="w-4 h-4 mr-2" /> Crear nueva clienta
            </Button>
          </div>
        ) : (
          <div className="space-y-4 py-4">
            <Input placeholder="Nombre" value={newClienta.nombre} onChange={(e) => setNewClienta(p => ({ ...p, nombre: e.target.value }))} />
            <Input placeholder="Teléfono" value={newClienta.telefono} onChange={(e) => setNewClienta(p => ({ ...p, telefono: e.target.value }))} />
            <div className="flex gap-2 pt-4">
              <Button variant="outline" className="flex-1" onClick={() => setIsNew(false)}>Volver</Button>
              <Button className="flex-1" onClick={handleCreateAndSelect} disabled={!newClienta.nombre || !newClienta.telefono || createClienta.isPending}>
                Crear y Agendar
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ProximaSesionModal({ open, onOpenChange, turnoId, clientaId, onSuccess }: any) {
  // Mock function assuming backend provides this hook
  // const { data: opciones } = useGetOpcionesProximaSesion(turnoId, { query: { enabled: open && !!turnoId } });
  // For UI safety, we will just show a success modal if the hook is missing or fails, or list turnos explicitly.
  const { data: jornadas } = useListJornadas({}, { query: { enabled: open } as any });
  const [jornadaId, setJornadaId] = useState<string>("");
  const { data: turnosLibres } = useListTurnos({ jornadaId: Number(jornadaId), estado: "libre" as any }, { query: { enabled: !!jornadaId } as any });
  const updateTurno = useUpdateTurno();

  const handleSelect = (destinoId: number) => {
    updateTurno.mutate({ id: destinoId, data: { clientaId, estado: "agendado" as any } }, { onSuccess });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Agendar Próxima Sesión?</DialogTitle>
          <DialogDescription>Elige una jornada y un turno libre para la próxima sesión.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Select value={jornadaId} onValueChange={setJornadaId}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona jornada" />
            </SelectTrigger>
            <SelectContent>
              {jornadas?.map((j) => (
                <SelectItem key={j.id} value={j.id.toString()}>{format(new Date(j.fecha), "dd/MM/yyyy")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="max-h-[200px] overflow-y-auto space-y-2 grid grid-cols-2 gap-2">
            {turnosLibres?.map((t) => (
              <Button key={t.id} variant="outline" onClick={() => handleSelect(t.id)}>
                {t.horaInicio}
              </Button>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>No agendar ahora</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReagendarModal({ open, onOpenChange, origenTurnoId, onSuccess }: any) {
  const { data: jornadas } = useListJornadas({}, { query: { enabled: open } as any });
  const [jornadaId, setJornadaId] = useState<string>("");
  const { data: turnosLibres } = useListTurnos({ jornadaId: Number(jornadaId), estado: "libre" as any }, { query: { enabled: !!jornadaId } as any });
  const updateTurno = useUpdateTurno();

  const handleSelect = (destinoId: number) => {
    updateTurno.mutate({ id: origenTurnoId, data: { turnoDestinoId: destinoId } }, { onSuccess });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reagendar Turno</DialogTitle>
          <DialogDescription>Selecciona el nuevo turno libre para mover a la clienta.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Select value={jornadaId} onValueChange={setJornadaId}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona jornada destino" />
            </SelectTrigger>
            <SelectContent>
              {jornadas?.map((j) => (
                <SelectItem key={j.id} value={j.id.toString()}>{format(new Date(j.fecha), "dd/MM/yyyy")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="max-h-[200px] overflow-y-auto grid grid-cols-2 gap-2">
            {turnosLibres?.map((t) => (
              <Button key={t.id} variant="outline" onClick={() => handleSelect(t.id)}>
                {t.horaInicio}
              </Button>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { Link } from "wouter";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Calendar as CalendarIcon, Pencil, XCircle } from "lucide-react";

import { useListJornadas, useCreateJornada, useUpdateJornada, getListJornadasQueryKey, getListTurnosQueryKey, getGetDashboardSummaryQueryKey } from "@/services/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function Jornadas() {
  const { data: jornadas, isLoading } = useListJornadas();
  const createJornada = useCreateJornada();
  const updateJornada = useUpdateJornada();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [openCreate, setOpenCreate] = useState(false);
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [observaciones, setObservaciones] = useState("");

  const [editJornada, setEditJornada] = useState<any | null>(null);
  const [editFecha, setEditFecha] = useState("");
  const [editModo, setEditModo] = useState("solo_fecha");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListJornadasQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListTurnosQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  const handleCreate = () => {
    if (!date) return;
    createJornada.mutate(
      { data: { fecha: format(date, "yyyy-MM-dd"), observaciones } },
      {
        onSuccess: () => {
          setOpenCreate(false);
          setObservaciones("");
          toast({ title: "Jornada creada" });
          invalidate();
        }
      }
    );
  };

  const openEdit = (jornada: any) => {
    setEditJornada(jornada);
    setEditFecha(jornada.fecha || "");
    setEditModo("solo_fecha");
  };

  const handleEdit = () => {
    if (!editJornada || !editFecha) return;
    updateJornada.mutate(
      { id: editJornada.id, data: { fecha: editFecha, modo: editModo } },
      {
        onSuccess: () => {
          setEditJornada(null);
          toast({ title: "Jornada actualizada" });
          invalidate();
        }
      }
    );
  };

  const handleCancel = (jornada: any) => {
    if (!confirm("¿Cancelar esta jornada? No elimina los turnos, solo cambia el estado de la jornada.")) return;

    updateJornada.mutate(
      { id: jornada.id, data: { estado: "Cancelada" } },
      {
        onSuccess: () => {
          toast({ title: "Jornada cancelada" });
          invalidate();
        }
      }
    );
  };

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Jornadas</h2>
          <p className="text-muted-foreground text-sm">Gestiona los días de depilación</p>
        </div>

        <Button onClick={() => setOpenCreate(true)} className="rounded-full shadow-md gap-2 h-11 px-6">
          <Plus className="w-4 h-4" />
          <span className="hidden md:inline">Nueva Jornada</span>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          [1, 2, 3].map(i => <Skeleton key={i} className="h-48 rounded-2xl" />)
        ) : jornadas?.length === 0 ? (
          <div className="col-span-full py-12 text-center text-muted-foreground">
            No hay jornadas creadas.
          </div>
        ) : (
          jornadas?.map((jornada) => {
            const ocupacion = Math.round((jornada.ocupados / jornada.totalTurnos) * 100) || 0;
            return (
              <Card key={jornada.id} className="rounded-2xl border-none shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-5 space-y-5">
                  <div className="flex justify-between items-start">
                    <Link href={`/agenda?jornada=${jornada.id}`} className="flex gap-3 min-w-0 flex-1">
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex flex-col items-center justify-center text-primary shrink-0">
                        <span className="text-xs font-medium uppercase">{format(new Date(jornada.fecha), "MMM", { locale: es })}</span>
                        <span className="text-lg font-bold leading-none">{format(new Date(jornada.fecha), "dd")}</span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-lg capitalize">{format(new Date(jornada.fecha), "EEEE", { locale: es })}</p>
                        <p className="text-xs text-muted-foreground capitalize">{jornada.estado}</p>
                        {jornada.observaciones && <p className="text-xs text-muted-foreground truncate mt-1">{jornada.observaciones}</p>}
                      </div>
                    </Link>

                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full" onClick={() => openEdit(jornada)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full text-red-600 hover:text-red-700" onClick={() => handleCancel(jornada)}>
                        <XCircle className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Ocupación</span>
                      <span className="font-medium">{ocupacion}%</span>
                    </div>
                    <Progress value={ocupacion} className="h-2 bg-secondary" />
                    <div className="flex justify-between text-xs text-muted-foreground pt-1">
                      <span>{jornada.ocupados} ocupados</span>
                      <span>{jornada.libres} libres</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button asChild size="sm" variant="outline" className="rounded-full flex-1">
                      <Link href={`/agenda?jornada=${jornada.id}`}>Ver turnos</Link>
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-full" onClick={() => openEdit(jornada)}>
                      Cambiar fecha
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="sm:max-w-[430px]">
          <DialogHeader>
            <DialogTitle>Crear Nueva Jornada</DialogTitle>
            <DialogDescription>Se generan turnos cada 30 minutos, de 08:00 a 19:30.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex justify-center">
              <Calendar
                mode="single"
                selected={date}
                onSelect={setDate}
                className="rounded-md border"
              />
            </div>
            <Input placeholder="Observaciones, por ejemplo: máquina confirmada" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenCreate(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={!date || createJornada.isPending}>
              {createJornada.isPending ? "Creando..." : "Crear Jornada"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editJornada} onOpenChange={(open) => !open && setEditJornada(null)}>
        <DialogContent className="sm:max-w-[430px]">
          <DialogHeader>
            <DialogTitle>Cambiar fecha de jornada</DialogTitle>
            <DialogDescription>
              Si hay clientas agendadas, podés marcarlas para reagendar por cambio de máquina.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Input type="date" value={editFecha} onChange={(e) => setEditFecha(e.target.value)} />
            <Select value={editModo} onValueChange={setEditModo}>
              <SelectTrigger>
                <SelectValue placeholder="Modo de cambio" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="solo_fecha">Solo cambiar fecha</SelectItem>
                <SelectItem value="marcar_reagendar">Cambiar y marcar clientas para reagendar</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditJornada(null)}>Cancelar</Button>
            <Button onClick={handleEdit} disabled={!editFecha || updateJornada.isPending}>
              Guardar cambio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

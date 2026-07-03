import { useState } from "react";
import { useListClientasParaReagendar, useListJornadas, useListTurnos, useUpdateTurno, getListClientasParaReagendarQueryKey, getGetDashboardSummaryQueryKey } from "@/services/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RefreshCw, CalendarIcon, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function Reagendar() {
  const { data: pendientes, isLoading } = useListClientasParaReagendar();
  
  const [reagendarOpen, setReagendarOpen] = useState(false);
  const [selectedTurnoId, setSelectedTurnoId] = useState<number | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleOpenReagendar = (id: number) => {
    setSelectedTurnoId(id);
    setReagendarOpen(true);
  };

  const handleSuccess = () => {
    setReagendarOpen(false);
    toast({ title: "Turno reagendado exitosamente" });
    queryClient.invalidateQueries({ queryKey: getListClientasParaReagendarQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-4xl mx-auto h-full overflow-y-auto">
      <div>
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <RefreshCw className="w-6 h-6 text-primary" />
          Pendientes de Reagendar
        </h2>
        <p className="text-muted-foreground text-sm mt-1">
          Clientas que necesitan un nuevo turno
        </p>
      </div>

      <div className="space-y-4 pb-20">
        {isLoading ? (
          [1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)
        ) : pendientes?.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-secondary/30 rounded-2xl border border-dashed">
            <RefreshCw className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p>No hay clientas pendientes de reagendar.</p>
          </div>
        ) : (
          pendientes?.map((turno) => (
            <Card key={turno.id} className="rounded-2xl shadow-sm border-red-100 bg-red-50/30">
              <CardContent className="p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-lg">{turno.clientaNombre}</h3>
                  <div className="flex items-center text-sm text-muted-foreground mt-1 gap-2">
                    <CalendarIcon className="w-4 h-4" />
                    <span>Turno original: {format(new Date(turno.fecha), "dd MMM yyyy", { locale: es })} a las {turno.horaInicio}</span>
                  </div>
                </div>
                <Button 
                  onClick={() => handleOpenReagendar(turno.id)} 
                  className="rounded-full gap-2 whitespace-nowrap bg-primary hover:bg-primary/90"
                >
                  Elegir nuevo turno <ArrowRight className="w-4 h-4" />
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <ReagendarModal
        open={reagendarOpen}
        onOpenChange={setReagendarOpen}
        origenTurnoId={selectedTurnoId}
        onSuccess={handleSuccess}
      />
    </div>
  );
}

// Reusing a similar Reagendar Modal logic from agenda.tsx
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
          <DialogDescription>Selecciona la jornada y el nuevo turno libre para mover a la clienta.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Select value={jornadaId} onValueChange={setJornadaId}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona jornada destino" />
            </SelectTrigger>
            <SelectContent>
              {jornadas?.map((j) => (
                <SelectItem key={j.id} value={j.id.toString()}>{format(new Date(j.fecha), "EEEE d 'de' MMM", { locale: es })}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {jornadaId && (
            <div className="max-h-[250px] overflow-y-auto grid grid-cols-3 gap-2 mt-4 p-1">
              {turnosLibres?.length === 0 ? (
                <p className="col-span-3 text-center text-sm text-muted-foreground py-4">No hay turnos libres en esta jornada</p>
              ) : (
                turnosLibres?.map((t) => (
                  <Button key={t.id} variant="outline" onClick={() => handleSelect(t.id)} className="w-full">
                    {t.horaInicio}
                  </Button>
                ))
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

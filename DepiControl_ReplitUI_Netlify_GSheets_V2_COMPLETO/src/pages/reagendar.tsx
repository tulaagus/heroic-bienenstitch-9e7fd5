import { useState } from "react";
import { useListClientasParaReagendar, useListJornadas, useListTurnos, useUpdateTurno, buildDefaultWhatsAppMessage, getListClientasParaReagendarQueryKey, getGetDashboardSummaryQueryKey, getListTurnosQueryKey } from "@/services/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RefreshCw, CalendarIcon, ArrowRight, MessageCircle } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppModal } from "@/components/whatsapp-modal";

export default function Reagendar() {
  const { data: pendientes, isLoading } = useListClientasParaReagendar();

  const [reagendarOpen, setReagendarOpen] = useState(false);
  const [selectedTurnoId, setSelectedTurnoId] = useState<number | null>(null);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waData, setWaData] = useState({ nombre: "", telefono: "", defaultMessage: "" });

  const queryClient = useQueryClient();
  const updateTurno = useUpdateTurno();
  const { toast } = useToast();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListClientasParaReagendarQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListTurnosQueryKey() });
  };

  const handleOpenReagendar = (id: number) => {
    setSelectedTurnoId(id);
    setReagendarOpen(true);
  };

  const handleSuccess = () => {
    setReagendarOpen(false);
    toast({ title: "Turno reagendado exitosamente" });
    invalidate();
  };

  const openWhatsApp = (turno: any) => {
    setWaData({
      nombre: turno.clientaNombre || "",
      telefono: turno.clientaTelefono || "",
      defaultMessage: `Hola ${turno.clientaMensaje || turno.clientaNombre} ☺️ ¿Cómo estás?\n\nTe escribo para coordinar un nuevo turno para tu sesión de depilación láser.\n\n¿Cuándo te queda cómodo asistir?`
    });
    setWaModalOpen(true);
  };

  const markNextMonth = (turno: any) => {
    updateTurno.mutate(
      { id: turno.id, data: { estado: "pasar_siguiente_mes" } },
      {
        onSuccess: () => {
          toast({ title: "Marcado para pasar al siguiente mes" });
          invalidate();
        }
      }
    );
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
                  <p className="text-xs text-muted-foreground mt-1">Estado: {turno.estadoOriginal || turno.estado}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button 
                    variant="outline"
                    onClick={() => openWhatsApp(turno)} 
                    className="rounded-full gap-2 whitespace-nowrap border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => markNextMonth(turno)} 
                    className="rounded-full gap-2 whitespace-nowrap"
                  >
                    Pasar al siguiente mes
                  </Button>
                  <Button 
                    onClick={() => handleOpenReagendar(turno.id)} 
                    className="rounded-full gap-2 whitespace-nowrap bg-primary hover:bg-primary/90"
                  >
                    Elegir nuevo turno <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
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

      <WhatsAppModal
        open={waModalOpen}
        onOpenChange={setWaModalOpen}
        clientaNombre={waData.nombre}
        clientaTelefono={waData.telefono}
        defaultMessage={waData.defaultMessage}
      />
    </div>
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
          <DialogDescription>Selecciona la jornada y el nuevo turno libre para mover a la clienta.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Select value={jornadaId} onValueChange={setJornadaId}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona jornada destino" />
            </SelectTrigger>
            <SelectContent>
              {jornadas?.map((j) => (
                <SelectItem key={j.id} value={j.id.toString()}>
                  {format(new Date(j.fecha), "dd/MM/yyyy", { locale: es })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="max-h-[240px] overflow-y-auto grid grid-cols-2 gap-2">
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

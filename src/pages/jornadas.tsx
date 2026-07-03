import { useListJornadas, useCreateJornada } from "@/services/api-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Calendar as CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { useQueryClient } from "@tanstack/react-query";
import { getListJornadasQueryKey } from "@/services/api-client";

export default function Jornadas() {
  const { data: jornadas, isLoading } = useListJornadas();
  const createJornada = useCreateJornada();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | undefined>(new Date());

  const handleCreate = () => {
    if (!date) return;
    createJornada.mutate({ data: { fecha: format(date, "yyyy-MM-dd") } }, {
      onSuccess: () => {
        setOpen(false);
        queryClient.invalidateQueries({ queryKey: getListJornadasQueryKey() });
      }
    });
  };

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Jornadas</h2>
          <p className="text-muted-foreground text-sm">Gestiona los días de depilación</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-full shadow-md gap-2 h-11 px-6">
              <Plus className="w-4 h-4" />
              <span className="hidden md:inline">Nueva Jornada</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>Crear Nueva Jornada</DialogTitle>
            </DialogHeader>
            <div className="flex justify-center py-4">
              <Calendar
                mode="single"
                selected={date}
                onSelect={setDate}
                className="rounded-md border"
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={handleCreate} disabled={!date || createJornada.isPending}>
                {createJornada.isPending ? "Creando..." : "Crear Jornada"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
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
              <Link key={jornada.id} href={`/agenda?jornada=${jornada.id}`}>
                <Card className="rounded-2xl border-none shadow-sm hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-5 space-y-5">
                    <div className="flex justify-between items-start">
                      <div className="flex gap-3">
                        <div className="w-12 h-12 rounded-xl bg-primary/10 flex flex-col items-center justify-center text-primary">
                          <span className="text-xs font-medium uppercase">{format(new Date(jornada.fecha), "MMM", { locale: es })}</span>
                          <span className="text-lg font-bold leading-none">{format(new Date(jornada.fecha), "dd")}</span>
                        </div>
                        <div>
                          <p className="font-semibold text-lg">{format(new Date(jornada.fecha), "EEEE", { locale: es })}</p>
                          <p className="text-xs text-muted-foreground capitalize">{jornada.estado}</p>
                        </div>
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
                  </CardContent>
                </Card>
              </Link>
            )
          })
        )}
      </div>
    </div>
  );
}

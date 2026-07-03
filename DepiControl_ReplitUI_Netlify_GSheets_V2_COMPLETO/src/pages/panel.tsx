import { useGetDashboardSummary } from "@/services/api-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Users, RefreshCw, CheckCircle, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export default function Panel() {
  const { data: summary, isLoading, isError } = useGetDashboardSummary();

  if (isLoading) {
    return (
      <div className="p-4 md:p-8 space-y-6">
        <h2 className="text-2xl font-bold">¡Hola! Tu resumen de hoy</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !summary) {
    return (
      <div className="p-4 md:p-8 text-center text-muted-foreground">
        Hubo un error cargando el panel.
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-5xl mx-auto">
      <div>
        <h2 className="text-3xl font-bold text-foreground mb-1">¡Hola!</h2>
        <p className="text-muted-foreground">Este es tu resumen de hoy.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <SummaryCard 
          title="Turnos Hoy" 
          value={summary.turnosHoy} 
          icon={Calendar} 
          color="bg-primary/10 text-primary"
        />
        <SummaryCard 
          title="Pendientes" 
          value={summary.turnosPendientesHoy} 
          icon={Clock} 
          color="bg-orange-100 text-orange-600"
        />
        <SummaryCard 
          title="Para Reagendar" 
          value={summary.pendientesReagenda} 
          icon={RefreshCw} 
          color="bg-red-100 text-red-600"
        />
        <SummaryCard 
          title="Clientas Activas" 
          value={summary.clientasActivas} 
          icon={Users} 
          color="bg-blue-100 text-blue-600"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <Card className="rounded-2xl border-none shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Próximas Jornadas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {summary.proximasJornadas.length === 0 ? (
              <p className="text-muted-foreground text-sm">No hay jornadas próximas.</p>
            ) : (
              summary.proximasJornadas.map(jornada => (
                <div key={jornada.id} className="flex items-center justify-between p-3 rounded-xl bg-secondary/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold">
                      {format(new Date(jornada.fecha), "dd")}
                    </div>
                    <div>
                      <p className="font-medium capitalize">{format(new Date(jornada.fecha), "MMMM", { locale: es })}</p>
                      <p className="text-xs text-muted-foreground">{jornada.ocupados} ocupados / {jornada.libres} libres</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg">Turnos Pendientes Hoy</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {summary.turnosPendientesHoyLista.length === 0 ? (
              <p className="text-muted-foreground text-sm">No hay turnos pendientes para hoy.</p>
            ) : (
              summary.turnosPendientesHoyLista.map(turno => (
                <div key={turno.id} className="flex items-center justify-between p-3 rounded-xl border border-border">
                  <div>
                    <p className="font-medium">{turno.clientaNombre || 'Sin asignar'}</p>
                    <p className="text-sm text-muted-foreground">{turno.horaInicio} - {turno.horaFin}</p>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-medium capitalize">
                    {turno.estado}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon, color }: any) {
  return (
    <Card className="rounded-2xl border-none shadow-sm overflow-hidden">
      <CardContent className="p-4 md:p-6 flex flex-col items-center justify-center text-center gap-2">
        <div className={`p-3 rounded-full ${color}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs font-medium text-muted-foreground mt-1">{title}</p>
        </div>
      </CardContent>
    </Card>
  );
}

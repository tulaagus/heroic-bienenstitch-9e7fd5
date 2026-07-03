import { useState } from "react";
import { useListClientas, useCreateClienta, useGetClienta, useUpdateClienta, getListClientasQueryKey, getGetClientaQueryKey } from "@/services/api-client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, UserPlus, Phone, CalendarIcon, MessageCircle, FileText } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppModal } from "@/components/whatsapp-modal";

export default function Clientas() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  
  const { data: clientas, isLoading } = useListClientas(debouncedSearch ? { search: debouncedSearch } : {});
  
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b space-y-4 shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Clientas</h2>
          <Button onClick={() => setCreateOpen(true)} className="rounded-full shadow-md gap-2 h-10 px-4">
            <UserPlus className="w-4 h-4" />
            <span className="hidden md:inline">Nueva</span>
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Buscar por nombre o teléfono..." 
            className="pl-9 bg-secondary/30 rounded-xl border-none h-12"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setTimeout(() => setDebouncedSearch(e.target.value), 500);
            }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-4xl mx-auto space-y-3 pb-20">
          {isLoading ? (
            [1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 w-full rounded-2xl" />)
          ) : clientas?.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No se encontraron clientas.
            </div>
          ) : (
            clientas?.map((clienta) => (
              <Card 
                key={clienta.id} 
                className="rounded-2xl border-none shadow-sm hover:shadow-md cursor-pointer transition-shadow"
                onClick={() => setDetailId(clienta.id)}
              >
                <CardContent className="p-4 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-lg">{clienta.nombre}</h3>
                    <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                      <Phone className="w-3 h-3" /> {clienta.telefono}
                    </p>
                  </div>
                  {clienta.proximaSesion && (
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground mb-1">Próxima sesión</p>
                      <div className="bg-primary/10 text-primary px-3 py-1 rounded-lg text-xs font-semibold">
                        {format(new Date(clienta.proximaSesion), "dd MMM", { locale: es })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      <CreateClientaModal open={createOpen} onOpenChange={setCreateOpen} />
      <ClientaDetailModal id={detailId} onOpenChange={(open) => !open && setDetailId(null)} />
    </div>
  );
}

function CreateClientaModal({ open, onOpenChange }: any) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");
  
  const createClienta = useCreateClienta();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSave = () => {
    createClienta.mutate({ data: { nombre, telefono, notas } }, {
      onSuccess: () => {
        onOpenChange(false);
        setNombre(""); setTelefono(""); setNotas("");
        toast({ title: "Clienta creada exitosamente" });
        queryClient.invalidateQueries({ queryKey: getListClientasQueryKey() });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nueva Clienta</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <Input placeholder="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <Input placeholder="Teléfono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          <Input placeholder="Notas (opcional)" value={notas} onChange={(e) => setNotas(e.target.value)} />
          <Button className="w-full" onClick={handleSave} disabled={!nombre || !telefono || createClienta.isPending}>
            Guardar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ClientaDetailModal({ id, onOpenChange }: { id: number | null; onOpenChange: (open: boolean) => void }) {
  const { data: clienta, isLoading } = useGetClienta(id as number, { query: { enabled: !!id } as any });
  const [waModalOpen, setWaModalOpen] = useState(false);

  if (!id) return null;

  return (
    <Dialog open={!!id} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] h-[85vh] sm:h-auto flex flex-col p-0 overflow-hidden">
        {isLoading || !clienta ? (
          <div className="p-8 space-y-4"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-4 w-1/3" /></div>
        ) : (
          <>
            <DialogHeader className="p-6 pb-4 border-b">
              <DialogTitle className="text-2xl">{clienta.nombre}</DialogTitle>
              <div className="flex items-center gap-2 text-muted-foreground mt-2">
                <Phone className="w-4 h-4" /> <span>{clienta.telefono}</span>
              </div>
              <div className="flex gap-2 mt-4">
                <Button variant="outline" className="flex-1 border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10" onClick={() => setWaModalOpen(true)}>
                  <MessageCircle className="w-4 h-4 mr-2" /> WhatsApp
                </Button>
              </div>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {clienta.notas && (
                <div className="bg-secondary/50 p-4 rounded-xl">
                  <h4 className="text-sm font-semibold flex items-center gap-2 mb-2"><FileText className="w-4 h-4" /> Notas</h4>
                  <p className="text-sm text-muted-foreground">{clienta.notas}</p>
                </div>
              )}
              
              <div>
                <h4 className="text-sm font-semibold flex items-center gap-2 mb-4"><CalendarIcon className="w-4 h-4" /> Historial de Turnos</h4>
                {clienta.historial.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay turnos registrados.</p>
                ) : (
                  <div className="space-y-3">
                    {clienta.historial.map((turno) => (
                      <div key={turno.id} className="flex justify-between items-center p-3 border rounded-xl">
                        <div>
                          <p className="font-medium text-sm">{format(new Date(turno.fecha), "dd MMM yyyy", { locale: es })}</p>
                          <p className="text-xs text-muted-foreground">{turno.horaInicio}</p>
                        </div>
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase status-${turno.estado}`}>
                          {turno.estado.replace("_", " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <WhatsAppModal 
              open={waModalOpen} 
              onOpenChange={setWaModalOpen}
              clientaNombre={clienta.nombre}
              clientaTelefono={clienta.telefono}
              defaultMessage={`Hola ${clienta.nombre}, te escribimos de DepiControl`}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Copy, MessageCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface WhatsAppModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientaNombre: string;
  clientaTelefono: string;
  defaultMessage: string;
}

export function WhatsAppModal({ open, onOpenChange, clientaNombre, clientaTelefono, defaultMessage }: WhatsAppModalProps) {
  const [message, setMessage] = useState(defaultMessage);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setMessage(defaultMessage);
    }
  }, [open, defaultMessage]);

  const handleCopy = () => {
    navigator.clipboard.writeText(message);
    toast({
      title: "Copiado al portapapeles",
      description: "El mensaje ha sido copiado.",
    });
  };

  const handleOpenWhatsApp = () => {
    const digitsOnly = clientaTelefono.replace(/\D/g, "");
    const url = `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Mensaje de WhatsApp</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div>
            <p className="text-sm font-medium">Para: {clientaNombre}</p>
            <p className="text-xs text-muted-foreground">{clientaTelefono}</p>
          </div>
          <Textarea 
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="min-h-[120px] resize-none"
            placeholder="Escribe el mensaje aquí..."
          />
        </div>
        <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-0">
          <Button variant="outline" className="w-full sm:w-auto gap-2" onClick={handleCopy}>
            <Copy className="w-4 h-4" /> Copiar
          </Button>
          <Button className="w-full sm:w-auto gap-2 bg-[#25D366] hover:bg-[#1DA851] text-white" onClick={handleOpenWhatsApp}>
            <MessageCircle className="w-4 h-4" /> Abrir WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

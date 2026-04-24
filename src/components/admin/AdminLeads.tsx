import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { ClipboardList, ExternalLink, Trash2, Search, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

interface LeadResponse {
  id: string;
  created_at: string;
  name: string;
  email: string;
  whatsapp: string;
  ja_comprou: string | null;
  fase_atual: string | null;
  motivo_nao_comprou: string | null;
  maior_trava: string | null;
  interesse_mes: string | null;
  com_passo_a_passo_comecaria: string | null;
  gostaria_aprender: string | null;
  equipamentos: string | null;
  conteudo_ajudaria: string | null;
  quer_mimo_whatsapp: string | null;
}

const AdminLeads = () => {
  const [leads, setLeads] = useState<LeadResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLead, setSelectedLead] = useState<LeadResponse | null>(null);

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("lead_form_responses")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setLeads(data || []);
    } catch (error: any) {
      toast.error("Erro ao carregar leads: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const deleteLead = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta resposta?")) return;

    try {
      const { error } = await supabase
        .from("lead_form_responses")
        .delete()
        .eq("id", id);

      if (error) throw error;
      setLeads(leads.filter(l => l.id !== id));
      toast.success("Resposta excluída com sucesso.");
    } catch (error: any) {
      toast.error("Erro ao excluir: " + error.message);
    }
  };

  const filteredLeads = leads.filter(l => 
    l.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    l.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    l.whatsapp.includes(searchTerm)
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-primary" />
            Leads e Pesquisas
          </h1>
          <p className="text-muted-foreground">Veja quem respondeu sua pesquisa e quais são suas maiores travas.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Buscar por nome, email..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button variant="outline" onClick={fetchLeads}>
            Atualizar
          </Button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>WhatsApp</TableHead>
              <TableHead>Fase Atual</TableHead>
              <TableHead>Já comprou?</TableHead>
              <TableHead>Mimo?</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-10">Carregando...</TableCell>
              </TableRow>
            ) : filteredLeads.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-10">Nenhuma resposta encontrada.</TableCell>
              </TableRow>
            ) : (
              filteredLeads.map((lead) => (
                <TableRow key={lead.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedLead(lead)}>
                  <TableCell className="whitespace-nowrap">
                    {new Date(lead.created_at).toLocaleDateString("pt-BR")}
                  </TableCell>
                  <TableCell className="font-medium">{lead.name}</TableCell>
                  <TableCell>{lead.whatsapp}</TableCell>
                  <TableCell className="capitalize">{lead.fase_atual || "-"}</TableCell>
                  <TableCell className="capitalize">{lead.ja_comprou || "-"}</TableCell>
                  <TableCell className="capitalize">
                    <span className={lead.quer_mimo_whatsapp === "sim" ? "text-green-600 font-bold" : ""}>
                      {lead.quer_mimo_whatsapp || "-"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" onClick={() => setSelectedLead(lead)}>
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteLead(lead.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!selectedLead} onOpenChange={() => setSelectedLead(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Detalhes da Pesquisa: {selectedLead?.name}
            </DialogTitle>
          </DialogHeader>
          
          {selectedLead && (
            <div className="space-y-6 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-bold">Email</p>
                  <p>{selectedLead.email}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-bold">WhatsApp</p>
                  <p>{selectedLead.whatsapp}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-bold">Já comprou?</p>
                  <p className="capitalize">{selectedLead.ja_comprou || "Não informado"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase font-bold">Fase Atual</p>
                  <p className="capitalize">{selectedLead.fase_atual || "Não informado"}</p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-bold">Maior Trava</p>
                <p className="bg-muted p-3 rounded-lg text-sm">{selectedLead.maior_trava || "Nenhuma informada"}</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-bold">Motivo de não ter comprado</p>
                <p className="bg-muted p-3 rounded-lg text-sm">{selectedLead.motivo_nao_comprou || "Nenhum informado"}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase font-bold">O que gostaria de aprender</p>
                  <p className="bg-muted p-3 rounded-lg text-sm">{selectedLead.gostaria_aprender || "-"}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase font-bold">Temas de interesse</p>
                  <p className="bg-muted p-3 rounded-lg text-sm">{selectedLead.interesse_mes || "-"}</p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-bold">Equipamentos que já tem</p>
                <p className="bg-muted p-3 rounded-lg text-sm">{selectedLead.equipamentos || "-"}</p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-bold">Tipo de conteúdo que ajudaria</p>
                <p className="bg-muted p-3 rounded-lg text-sm">{selectedLead.conteudo_ajudaria || "-"}</p>
              </div>

              <div className="flex items-center justify-between p-4 bg-primary/5 border border-primary/20 rounded-xl">
                <div>
                  <p className="font-bold text-primary">Quer um mimo no WhatsApp?</p>
                  <p className="text-sm text-muted-foreground">Envie o presente para ela agora!</p>
                </div>
                <div className={`px-4 py-1 rounded-full font-bold uppercase ${selectedLead.quer_mimo_whatsapp === "sim" ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                  {selectedLead.quer_mimo_whatsapp || "Não"}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedLead(null)}>Fechar</Button>
                <Button 
                  onClick={() => {
                    const msg = encodeURIComponent(`Olá ${selectedLead.name}! Vi que você respondeu minha pesquisa e marcou que gostaria de um mimo exclusivo. Aqui está o seu presente...`);
                    window.open(`https://wa.me/55${selectedLead.whatsapp.replace(/\D/g, '')}?text=${msg}`, '_blank');
                  }}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  Enviar Mimo via WhatsApp
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminLeads;
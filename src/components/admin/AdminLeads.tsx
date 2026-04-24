import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ClipboardList, Trash2, Search, Download, MessageCircle, Copy, Eye, Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

const FIELD_LABELS: Record<string, string> = {
  ja_comprou: "Já comprou?",
  fase_atual: "Fase atual",
  motivo_nao_comprou: "Motivo de não ter comprado",
  maior_trava: "Maior trava",
  interesse_mes: "Tema de interesse",
  com_passo_a_passo_comecaria: "Começaria com passo a passo?",
  gostaria_aprender: "Gostaria de aprender",
  equipamentos: "Equipamentos",
  conteudo_ajudaria: "Conteúdo que ajudaria",
  quer_mimo_whatsapp: "Quer mimo no WhatsApp?",
};

const sanitizePhone = (phone: string) => phone.replace(/\D/g, "");

const AdminLeads = () => {
  const [leads, setLeads] = useState<LeadResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [viewLead, setViewLead] = useState<LeadResponse | null>(null);
  const [waOpen, setWaOpen] = useState(false);
  const [waMessage, setWaMessage] = useState(
    "Oi {nome}! 💖 Vi que você respondeu nossa pesquisa. Preparei um mimo especial pra você!"
  );

  useEffect(() => { fetchLeads(); }, []);

  const fetchLeads = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("lead_form_responses")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      toast.error("Erro ao carregar: " + error.message);
    } else {
      setLeads(data || []);
    }
    setLoading(false);
  };

  const filtered = useMemo(() => {
    const t = searchTerm.toLowerCase().trim();
    if (!t) return leads;
    return leads.filter(l =>
      l.name?.toLowerCase().includes(t) ||
      l.email?.toLowerCase().includes(t) ||
      l.whatsapp?.includes(t)
    );
  }, [leads, searchTerm]);

  const allSelected = filtered.length > 0 && filtered.every(l => selectedIds.has(l.id));
  const selectedLeads = leads.filter(l => selectedIds.has(l.id));

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map(l => l.id)));
    }
  };

  const toggleOne = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const deleteLead = async (id: string) => {
    if (!confirm("Excluir esta resposta?")) return;
    const { error } = await supabase.from("lead_form_responses").delete().eq("id", id);
    if (error) return toast.error("Erro: " + error.message);
    setLeads(leads.filter(l => l.id !== id));
    toast.success("Excluído.");
  };

  const exportCSV = () => {
    const rows = (selectedIds.size ? selectedLeads : filtered);
    if (!rows.length) return toast.error("Nenhum lead para exportar.");
    const headers = ["Data", "Nome", "Email", "WhatsApp", ...Object.values(FIELD_LABELS)];
    const csvRows = [headers.join(",")];
    rows.forEach(l => {
      const line = [
        new Date(l.created_at).toLocaleString("pt-BR"),
        l.name, l.email, l.whatsapp,
        ...Object.keys(FIELD_LABELS).map(k => (l as any)[k] || ""),
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(",");
      csvRows.push(line);
    });
    const blob = new Blob(["\uFEFF" + csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${rows.length} lead(s) exportado(s).`);
  };

  const copyContacts = () => {
    const rows = selectedIds.size ? selectedLeads : filtered;
    if (!rows.length) return toast.error("Selecione ao menos 1 lead.");
    const text = rows.map(l => `${l.name} - ${l.whatsapp} - ${l.email}`).join("\n");
    navigator.clipboard.writeText(text);
    toast.success(`${rows.length} contato(s) copiado(s).`);
  };

  const sendWhatsapps = () => {
    if (!selectedLeads.length) return toast.error("Selecione ao menos 1 lead.");
    selectedLeads.forEach((lead, i) => {
      const msg = waMessage.replace(/\{nome\}/gi, lead.name.split(" ")[0]);
      const phone = sanitizePhone(lead.whatsapp);
      const fullPhone = phone.startsWith("55") ? phone : `55${phone}`;
      const url = `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
      // Stagger to avoid popup blocker
      setTimeout(() => window.open(url, "_blank"), i * 300);
    });
    setWaOpen(false);
    toast.success(`Abrindo ${selectedLeads.length} conversa(s)...`);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-primary" />
            Leads / Respostas da Pesquisa
          </h1>
          <p className="text-muted-foreground text-sm">
            {leads.length} resposta(s) total · {selectedIds.size} selecionada(s)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar nome, email, WhatsApp..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button variant="outline" size="sm" onClick={fetchLeads}>Atualizar</Button>
        </div>
      </div>

      {/* Action bar */}
      <div className="flex flex-wrap gap-2 p-3 bg-muted/40 border border-border rounded-lg">
        <Button
          size="sm"
          onClick={() => setWaOpen(true)}
          disabled={!selectedIds.size}
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          <MessageCircle className="h-4 w-4 mr-2" />
          Enviar WhatsApp ({selectedIds.size})
        </Button>
        <Button size="sm" variant="outline" onClick={copyContacts}>
          <Copy className="h-4 w-4 mr-2" />
          Copiar contatos
        </Button>
        <Button size="sm" variant="outline" onClick={exportCSV}>
          <Download className="h-4 w-4 mr-2" />
          Exportar CSV
        </Button>
        {selectedIds.size > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
            Limpar seleção
          </Button>
        )}
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
              </TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>WhatsApp</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Mimo?</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-10">Carregando...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                Nenhuma resposta ainda. Compartilhe o link <code className="bg-muted px-1 rounded">/pesquisa</code> para captar leads.
              </TableCell></TableRow>
            ) : (
              filtered.map(lead => (
                <TableRow key={lead.id} className={selectedIds.has(lead.id) ? "bg-primary/5" : ""}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.has(lead.id)}
                      onCheckedChange={() => toggleOne(lead.id)}
                    />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {new Date(lead.created_at).toLocaleDateString("pt-BR")}
                  </TableCell>
                  <TableCell className="font-medium">{lead.name}</TableCell>
                  <TableCell className="text-sm">{lead.whatsapp}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{lead.email}</TableCell>
                  <TableCell>
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                      lead.quer_mimo_whatsapp === "sim"
                        ? "bg-green-100 text-green-700"
                        : "bg-muted text-muted-foreground"
                    }`}>
                      {lead.quer_mimo_whatsapp || "-"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => setViewLead(lead)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-green-600"
                        onClick={() => {
                          const phone = sanitizePhone(lead.whatsapp);
                          window.open(`https://wa.me/${phone.startsWith("55") ? phone : `55${phone}`}`, "_blank");
                        }}
                      >
                        <MessageCircle className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        onClick={() => deleteLead(lead.id)}
                      >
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

      {/* Detalhes Dialog */}
      <Dialog open={!!viewLead} onOpenChange={() => setViewLead(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Resposta de {viewLead?.name}</DialogTitle>
          </DialogHeader>
          {viewLead && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">Email:</span><br/>{viewLead.email}</div>
                <div><span className="text-muted-foreground">WhatsApp:</span><br/>{viewLead.whatsapp}</div>
              </div>
              {Object.entries(FIELD_LABELS).map(([key, label]) => (
                <div key={key}>
                  <p className="text-xs uppercase font-bold text-muted-foreground">{label}</p>
                  <p className="bg-muted p-2 rounded text-sm mt-1">{(viewLead as any)[key] || "—"}</p>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* WhatsApp em massa */}
      <Dialog open={waOpen} onOpenChange={setWaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar WhatsApp para {selectedIds.size} lead(s)</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Use <code className="bg-muted px-1 rounded">{"{nome}"}</code> para personalizar com o primeiro nome do lead.
            </p>
            <Textarea
              value={waMessage}
              onChange={(e) => setWaMessage(e.target.value)}
              rows={5}
              placeholder="Digite sua mensagem..."
            />
            <p className="text-xs text-muted-foreground">
              Será aberta uma aba do WhatsApp Web para cada lead selecionado.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWaOpen(false)}>Cancelar</Button>
            <Button onClick={sendWhatsapps} className="bg-green-600 hover:bg-green-700 text-white">
              <Send className="h-4 w-4 mr-2" />
              Enviar agora
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminLeads;

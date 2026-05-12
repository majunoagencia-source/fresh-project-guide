import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Clock, 
  Search,
  ChevronDown,
  ChevronUp,
  Activity,
  History
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface WebhookSummary {
  status: string;
  total_count: number;
  oldest_event: string;
  newest_event: string;
  avg_attempts: number;
}

interface WebhookLog {
  id: string;
  provider_event_id: string;
  status: string;
  attempts: number;
  last_error: string | null;
  created_at: string;
  processed_at: string | null;
  next_retry_at: string | null;
  payload: any;
  headers: any;
}

const AdminWebhooks = () => {
  const [summary, setSummary] = useState<WebhookSummary[]>([]);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: summaryData, error: summaryError } = await supabase
        .from("webhook_operations_summary" as any)
        .select("*");

      if (summaryError) throw summaryError;
      setSummary(summaryData || []);

      const { data: logData, error: logError } = await supabase
        .from("processed_webhooks")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (logError) throw logError;
      setLogs(logData || []);
    } catch (error: any) {
      console.error("Error fetching webhooks:", error);
      toast.error("Erro ao carregar dados dos webhooks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRetry = async (eventId: string) => {
    try {
      toast.loading("Reprocessando webhook...");
      const { data, error } = await supabase.functions.invoke("mp-webhook", {
        body: { id: eventId, force_retry: true } // Standard MP-like payload might be different, but our function will handle it
      });

      if (error) throw error;
      toast.success("Webhook reprocessado com sucesso");
      fetchData();
    } catch (error: any) {
      console.error("Error retrying webhook:", error);
      toast.error("Erro ao reprocessar: " + error.message);
    } finally {
      toast.dismiss();
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "processed":
        return <Badge className="bg-green-100 text-green-800 border-green-200">Processado</Badge>;
      case "processing":
        return <Badge className="bg-blue-100 text-blue-800 border-blue-200 animate-pulse">Processando</Badge>;
      case "pending":
        return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Pendente</Badge>;
      case "retrying":
        return <Badge className="bg-orange-100 text-orange-800 border-orange-200">Tentando Novamente</Badge>;
      case "failed":
        return <Badge variant="destructive">Falhou</Badge>;
      case "security_failed":
        return <Badge variant="destructive" className="bg-red-800 text-white">Segurança</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const filteredLogs = logs.filter(log => 
    log.provider_event_id.includes(search) || 
    log.last_error?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Resiliência de Pagamentos</h1>
          <p className="text-muted-foreground text-sm">Monitoramento e recuperação automática de webhooks</p>
        </div>
        <Button onClick={fetchData} variant="outline" className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {summary.map((s) => (
          <Card key={s.status}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex justify-between items-center">
                {getStatusBadge(s.status)}
                <span className="text-2xl font-bold">{s.total_count}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Último: {format(new Date(s.newest_event), "dd/MM HH:mm", { locale: ptBR })}
              </p>
            </CardContent>
          </Card>
        ))}
        {summary.length === 0 && !loading && (
          <Card className="col-span-full border-dashed border-2 flex items-center justify-center p-12">
            <div className="text-center space-y-2">
              <Activity className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="text-muted-foreground">Nenhum webhook registrado ainda.</p>
            </div>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Histórico de Eventos</CardTitle>
              <CardDescription>Os 50 eventos mais recentes recebidos do provedor</CardDescription>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar ID ou Erro..." 
                className="pl-8" 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10"></TableHead>
                <TableHead>Data</TableHead>
                <TableHead>ID Provedor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Tentativas</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.map((log) => (
                <>
                  <TableRow key={log.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setExpandedRow(expandedRow === log.id ? null : log.id)}>
                    <TableCell>
                      {expandedRow === log.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </TableCell>
                    <TableCell className="text-sm">
                      {format(new Date(log.created_at), "dd/MM HH:mm:ss")}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{log.provider_event_id}</TableCell>
                    <TableCell>{getStatusBadge(log.status)}</TableCell>
                    <TableCell>{log.attempts}</TableCell>
                    <TableCell>
                      {log.status !== 'processed' && (
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="h-8 gap-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRetry(log.provider_event_id);
                          }}
                        >
                          <RefreshCw className="h-3 w-3" />
                          Reprocessar
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                  {expandedRow === log.id && (
                    <TableRow className="bg-muted/30">
                      <TableCell colSpan={6} className="p-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div className="space-y-2">
                            <h4 className="font-semibold flex items-center gap-2">
                              <AlertCircle className="h-4 w-4" /> Último Erro
                            </h4>
                            <pre className="bg-background p-2 rounded border text-xs whitespace-pre-wrap max-h-32 overflow-y-auto">
                              {log.last_error || "Nenhum erro registrado"}
                            </pre>
                            
                            <h4 className="font-semibold flex items-center gap-2 mt-4">
                              <Clock className="h-4 w-4" /> Próxima Tentativa
                            </h4>
                            <p>{log.next_retry_at ? format(new Date(log.next_retry_at), "dd/MM HH:mm:ss") : "Nenhuma agendada"}</p>
                          </div>
                          <div className="space-y-2">
                            <h4 className="font-semibold flex items-center gap-2">
                              <History className="h-4 w-4" /> Payload
                            </h4>
                            <pre className="bg-background p-2 rounded border text-xs whitespace-pre-wrap max-h-64 overflow-y-auto">
                              {JSON.stringify(log.payload, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </>
              ))}
              {filteredLogs.length === 0 && !loading && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhum evento encontrado para esta busca.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminWebhooks;

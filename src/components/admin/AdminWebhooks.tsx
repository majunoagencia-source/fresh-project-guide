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
  History,
  ShieldAlert,
  Heart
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";
import { format, formatDistanceToNow } from "date-fns";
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

interface SystemAlert {
  id: string;
  type: string;
  severity: string;
  message: string;
  created_at: string;
  resolved: boolean;
}

interface SystemHealth {
  id: string;
  last_run: string;
  status: string;
}

const AdminWebhooks = () => {
  const [summary, setSummary] = useState<WebhookSummary[]>([]);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch Summary
      const { data: summaryData } = await supabase.from("webhook_operations_summary" as any).select("*");
      setSummary(summaryData || []);

      // Fetch Logs
      const { data: logData } = await supabase.from("processed_webhooks").select("*").order("created_at", { ascending: false }).limit(50);
      setLogs(logData || []);

      // Fetch Alerts
      const { data: alertData } = await supabase.from("system_alerts").select("*").eq("resolved", false).order("created_at", { ascending: false });
      setAlerts(alertData || []);

      // Fetch Health
      const { data: healthData } = await supabase.from("system_health").select("*").eq("id", "webhook_recovery").single();
      setHealth(healthData);

    } catch (error: any) {
      console.error("Error fetching webhooks:", error);
      toast.error("Erro ao carregar dados");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Auto refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const [cancelingLegacy, setCancelingLegacy] = useState(false);
  const handleCancelLegacyMonthly = async () => {
    if (!confirm("Cancelar TODAS as assinaturas mensais recorrentes legadas no Mercado Pago? Esta ação é irreversível.")) return;
    setCancelingLegacy(true);
    try {
      const { data, error } = await supabase.functions.invoke("cancel-legacy-monthly");
      if (error) throw error;
      const results: any[] = Array.isArray(data?.results) ? data.results : [];
      const cancelledCount = results.reduce(
        (acc, r) => acc + (Array.isArray(r.preapprovals) ? r.preapprovals.filter((p: any) => p.status === "cancelled").length : 0),
        0
      );
      toast.success(`Concluído: ${cancelledCount} assinatura(s) cancelada(s) de ${results.length} conta(s).`);
      fetchData();
    } catch (error: any) {
      toast.error("Erro: " + (error.message || error));
    } finally {
      setCancelingLegacy(false);
    }
  };

  const handleRetry = async (eventId: string) => {
    try {
      toast.loading("Iniciando reprocessamento...");
      const { data, error } = await supabase.functions.invoke("mp-webhook", {
        body: { id: eventId }
      });
      if (error) throw error;
      toast.success("Evento processado!");
      fetchData();
    } catch (error: any) {
      toast.error("Erro: " + error.message);
    } finally {
      toast.dismiss();
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "processed": return <Badge className="bg-green-100 text-green-800 border-green-200">Processado</Badge>;
      case "processing": return <Badge className="bg-blue-100 text-blue-800 border-blue-200 animate-pulse">Processando</Badge>;
      case "pending": return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Pendente</Badge>;
      case "retrying": return <Badge className="bg-orange-100 text-orange-800 border-orange-200">Em Fila de Retry</Badge>;
      case "failed": return <Badge variant="destructive">Falhou</Badge>;
      case "security_failed": return <Badge variant="destructive" className="bg-red-900">Segurança</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const filteredLogs = logs.filter(log => 
    log.provider_event_id.includes(search) || 
    log.last_error?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldAlert className="text-primary" /> 
            Resiliência de Pagamentos
          </h1>
          <p className="text-muted-foreground">Sistema Anti-Falha e Dead Letter Queue (DLQ)</p>
        </div>
        <div className="flex items-center gap-3">
          {health && (
            <div className="flex items-center gap-2 px-3 py-1 bg-muted rounded-full text-xs">
              <Heart className={`h-3 w-3 ${new Date(health.last_run).getTime() > Date.now() - 600000 ? "text-green-500 fill-green-500" : "text-red-500 animate-pulse"}`} />
              Auto-Recovery: {formatDistanceToNow(new Date(health.last_run), { addSuffix: true, locale: ptBR })}
            </div>
          )}
          <Button onClick={handleCancelLegacyMonthly} variant="destructive" size="sm" disabled={cancelingLegacy} className="gap-2">
            <XCircle className={`h-3 w-3 ${cancelingLegacy ? "animate-spin" : ""}`} />
            Cancelar Mensais Legadas
          </Button>
          <Button onClick={fetchData} variant="outline" size="sm" className="gap-2">
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="space-y-3">
          {alerts.map(alert => (
            <Alert key={alert.id} variant={alert.severity === 'critical' ? 'destructive' : 'default'} className="border-l-4">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle className="font-bold">{alert.severity === 'critical' ? 'CRÍTICO' : 'ALERTA'}: {alert.type}</AlertTitle>
              <AlertDescription className="flex justify-between items-center">
                <span>{alert.message}</span>
                <span className="text-xs opacity-70">{format(new Date(alert.created_at), "HH:mm")}</span>
              </AlertDescription>
            </Alert>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {summary.map((s) => (
          <Card key={s.status} className="border-l-4" style={{ borderLeftColor: s.status === 'processed' ? '#22c55e' : s.status === 'failed' ? '#ef4444' : '#f59e0b' }}>
            <CardContent className="pt-4 flex justify-between items-center">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-bold">{s.status}</p>
                <p className="text-2xl font-bold">{s.total_count}</p>
              </div>
              {getStatusBadge(s.status)}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle className="text-lg font-bold">Monitoramento de Webhooks (DLQ)</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar por ID ou Erro..." className="pl-8 h-9 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-8"></TableHead>
                  <TableHead>Data Recebimento</TableHead>
                  <TableHead>ID Evento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Attempts</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <>
                    <TableRow key={log.id} className="cursor-pointer group" onClick={() => setExpandedRow(expandedRow === log.id ? null : log.id)}>
                      <TableCell>
                        {expandedRow === log.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </TableCell>
                      <TableCell className="text-sm font-medium">
                        {format(new Date(log.created_at), "dd/MM HH:mm:ss")}
                      </TableCell>
                      <TableCell className="font-mono text-[10px] text-muted-foreground">{log.provider_event_id}</TableCell>
                      <TableCell>{getStatusBadge(log.status)}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={log.attempts > 1 ? "text-orange-500 border-orange-200" : ""}>
                          {log.attempts}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {log.status !== 'processed' && (
                          <Button size="sm" variant="outline" className="h-8 group-hover:bg-primary group-hover:text-primary-foreground" onClick={(e) => { e.stopPropagation(); handleRetry(log.provider_event_id); }}>
                            Retry
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                    {expandedRow === log.id && (
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={6} className="p-0">
                          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-top-2">
                            <div className="space-y-4">
                              <div className="space-y-1">
                                <h4 className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1">
                                  <AlertCircle className="h-3 w-3" /> Log de Erro
                                </h4>
                                <div className="bg-background p-3 rounded border text-[11px] font-mono whitespace-pre-wrap text-red-500 overflow-x-auto">
                                  {log.last_error || "No errors recorded."}
                                </div>
                              </div>
                              {log.next_retry_at && (
                                <div className="flex items-center gap-2 text-xs">
                                  <Clock className="h-3 w-3 text-orange-500" />
                                  <span className="font-bold">Próxima tentativa automática:</span>
                                  {format(new Date(log.next_retry_at), "dd/MM HH:mm:ss")}
                                </div>
                              )}
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1">
                                <History className="h-3 w-3" /> Payload do Evento
                              </h4>
                              <pre className="bg-background p-3 rounded border text-[10px] whitespace-pre-wrap max-h-48 overflow-y-auto">
                                {JSON.stringify(log.payload, null, 2)}
                              </pre>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminWebhooks;

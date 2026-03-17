import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { toast } from "sonner";
import {
  Lock, Calculator as CalcIcon, Plus, Trash2, Edit2, Package, Scissors,
  DollarSign, Clock, TrendingUp, Sparkles, Crown, ArrowLeft, Save, X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

// ─── Types ───
interface Material {
  id: string;
  name: string;
  quantity_bought: number;
  price_paid: number;
  unit: string;
}

interface ProjectMaterial {
  material_id: string;
  quantity_used: number;
}

interface Project {
  id: string;
  name: string;
  client_name: string | null;
  time_minutes: number;
  other_costs: number;
  profit_margin: number;
  hourly_rate: number;
  total_material_cost: number;
  total_labor_cost: number;
  total_cost: number;
  suggested_price: number;
  profit: number;
  created_at: string;
}

interface HourlyConfig {
  desired_salary: number;
  hours_per_day: number;
  days_per_week: number;
  weeks_per_month: number;
  manual_rate: number | null;
}

// ─── Access Gate ───
const LockedCalculator = ({ onUpgrade }: { onUpgrade: () => void }) => (
  <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
    <div className="relative mb-6">
      <div className="h-24 w-24 rounded-3xl bg-primary/10 flex items-center justify-center">
        <CalcIcon className="h-12 w-12 text-primary/40" />
      </div>
      <div className="absolute -bottom-2 -right-2 h-10 w-10 rounded-full bg-card border-2 border-border flex items-center justify-center">
        <Lock className="h-5 w-5 text-muted-foreground" />
      </div>
    </div>
    <h2 className="text-xl font-bold text-foreground mb-2">Calculadora Artesã</h2>
    <p className="text-sm text-muted-foreground mb-1">Recurso Premium</p>
    <p className="text-xs text-muted-foreground/70 max-w-xs mb-6">
      Disponível apenas nos planos semestral e anual
    </p>
    <Button onClick={onUpgrade} className="gap-2">
      <Crown className="h-4 w-4" />
      Desbloquear recurso
    </Button>
  </div>
);

const UpgradeModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const navigate = useNavigate();
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Crown className="h-5 w-5 text-primary" />
            Calculadora Artesã
          </DialogTitle>
          <DialogDescription className="text-left space-y-3 pt-3">
            <p>Uma ferramenta exclusiva que ajuda você a:</p>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2"><DollarSign className="h-4 w-4 text-primary mt-0.5 shrink-0" /> Calcular o custo real das suas peças</li>
              <li className="flex items-start gap-2"><Clock className="h-4 w-4 text-primary mt-0.5 shrink-0" /> Calcular o valor da sua mão de obra</li>
              <li className="flex items-start gap-2"><TrendingUp className="h-4 w-4 text-primary mt-0.5 shrink-0" /> Definir o preço correto de venda</li>
              <li className="flex items-start gap-2"><Sparkles className="h-4 w-4 text-primary mt-0.5 shrink-0" /> Descobrir seu lucro real</li>
            </ul>
            <p className="text-xs text-muted-foreground pt-2">
              Disponível nos planos Semestral e Anual.
            </p>
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 pt-2">
          <Button className="w-full gap-2" onClick={() => navigate("/planos?plan=semestral")}> 
            <Crown className="h-4 w-4" />
            Quero o plano semestral
          </Button>
          <Button variant="secondary" className="w-full gap-2" onClick={() => navigate("/planos?plan=anual")}>
            <Sparkles className="h-4 w-4" />
            Quero o plano anual
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ─── Main Page ───
const CalculatorPage = () => {
  const { user, profile, isAdmin } = useAuth();
  const isMobile = useIsMobile();
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const hasAccess = isAdmin || profile?.plan_type === "semestral" || profile?.plan_type === "anual";

  return (
    <SidebarProvider defaultOpen={!isMobile}>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
            <div className="flex items-center gap-3 px-4 py-3">
              <SidebarTrigger className="h-9 w-9" />
              <div className="flex items-center gap-2">
                <CalcIcon className="h-5 w-5 text-primary" />
                <span className="font-semibold text-foreground text-sm">Calculadora Artesã</span>
              </div>
              <Link to="/" className="ml-auto">
                <Button variant="ghost" size="sm" className="text-xs gap-1">
                  <ArrowLeft className="h-3 w-3" /> Voltar
                </Button>
              </Link>
            </div>
          </header>

          <main className="px-4 py-6 pb-24 lg:pb-8">
            {hasAccess ? (
              <CalculatorContent userId={user!.id} />
            ) : (
              <LockedCalculator onUpgrade={() => setUpgradeOpen(true)} />
            )}
          </main>
        </div>
      </div>
      <UpgradeModal open={upgradeOpen} onClose={() => setUpgradeOpen(false)} />
    </SidebarProvider>
  );
};

// ─── Calculator Content ───
type Tab = "materiais" | "nova-peca" | "historico" | "valor-hora";

const CalculatorContent = ({ userId }: { userId: string }) => {
  const [tab, setTab] = useState<Tab>("materiais");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [hourlyConfig, setHourlyConfig] = useState<HourlyConfig>({
    desired_salary: 0, hours_per_day: 8, days_per_week: 5, weeks_per_month: 4, manual_rate: null,
  });
  const [loading, setLoading] = useState(true);

  // Fetch all data
  useEffect(() => {
    const fetch = async () => {
      const [matRes, projRes, configRes] = await Promise.all([
        supabase.from("calculator_materials").select("*").eq("user_id", userId).order("created_at"),
        supabase.from("calculator_projects").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
        supabase.from("calculator_hourly_config").select("*").eq("user_id", userId).single(),
      ]);
      setMaterials((matRes.data as Material[]) || []);
      setProjects((projRes.data as Project[]) || []);
      if (configRes.data) {
        const c = configRes.data as any;
        setHourlyConfig({
          desired_salary: c.desired_salary || 0,
          hours_per_day: c.hours_per_day || 8,
          days_per_week: c.days_per_week || 5,
          weeks_per_month: c.weeks_per_month || 4,
          manual_rate: c.manual_rate,
        });
      }
      setLoading(false);
    };
    fetch();
  }, [userId]);

  const effectiveRate = useMemo(() => {
    if (hourlyConfig.manual_rate && hourlyConfig.manual_rate > 0) return hourlyConfig.manual_rate;
    const { desired_salary, hours_per_day, days_per_week, weeks_per_month } = hourlyConfig;
    const totalHours = hours_per_day * days_per_week * weeks_per_month;
    return totalHours > 0 ? desired_salary / totalHours : 0;
  }, [hourlyConfig]);

  const tabs: { key: Tab; label: string; icon: any }[] = [
    { key: "materiais", label: "Materiais", icon: Package },
    { key: "nova-peca", label: "Nova Peça", icon: Scissors },
    { key: "historico", label: "Histórico", icon: TrendingUp },
    { key: "valor-hora", label: "Valor/Hora", icon: Clock },
  ];

  if (loading) return <div className="flex justify-center py-16"><div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6">
      {/* Tab bar */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              tab === t.key
                ? "bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground border border-border hover:text-foreground"
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "materiais" && (
        <MaterialsTab materials={materials} setMaterials={setMaterials} userId={userId} />
      )}
      {tab === "nova-peca" && (
        <NewPieceTab
          materials={materials}
          userId={userId}
          hourlyRate={effectiveRate}
          onSaved={(p) => { setProjects((prev) => [p, ...prev]); setTab("historico"); }}
        />
      )}
      {tab === "historico" && (
        <HistoryTab projects={projects} setProjects={setProjects} />
      )}
      {tab === "valor-hora" && (
        <HourlyRateTab config={hourlyConfig} setConfig={setHourlyConfig} effectiveRate={effectiveRate} userId={userId} />
      )}
    </div>
  );
};

// ─── Materials Tab ───
const MaterialsTab = ({ materials, setMaterials, userId }: { materials: Material[]; setMaterials: React.Dispatch<React.SetStateAction<Material[]>>; userId: string }) => {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("unidade");
  const [editId, setEditId] = useState<string | null>(null);

  const units = ["unidade", "metro", "kg", "litro", "folha", "rolo", "pacote"];

  const handleSave = async () => {
    if (!name.trim()) { toast.error("Informe o nome do material"); return; }
    const q = parseFloat(qty) || 1;
    const p = parseFloat(price) || 0;

    if (editId) {
      const { error } = await supabase.from("calculator_materials").update({ name, quantity_bought: q, price_paid: p, unit }).eq("id", editId);
      if (error) { toast.error("Erro ao atualizar"); return; }
      setMaterials((prev) => prev.map((m) => m.id === editId ? { ...m, name, quantity_bought: q, price_paid: p, unit } : m));
      toast.success("Material atualizado!");
    } else {
      const { data, error } = await supabase.from("calculator_materials").insert({ user_id: userId, name, quantity_bought: q, price_paid: p, unit }).select().single();
      if (error) { toast.error("Erro ao salvar"); return; }
      setMaterials((prev) => [...prev, data as Material]);
      toast.success("Material adicionado!");
    }
    resetForm();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("calculator_materials").delete().eq("id", id);
    setMaterials((prev) => prev.filter((m) => m.id !== id));
    toast.success("Material removido");
  };

  const startEdit = (m: Material) => {
    setEditId(m.id);
    setName(m.name);
    setQty(String(m.quantity_bought));
    setPrice(String(m.price_paid));
    setUnit(m.unit);
  };

  const resetForm = () => { setEditId(null); setName(""); setQty(""); setPrice(""); setUnit("unidade"); };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            {editId ? "Editar Material" : "Novo Material"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Nome do material" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input placeholder="Quantidade" type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
            <Input placeholder="Valor pago (R$)" type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {units.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
          <div className="flex gap-2">
            <Button onClick={handleSave} className="flex-1 gap-2">
              <Save className="h-4 w-4" />
              {editId ? "Atualizar" : "Adicionar"}
            </Button>
            {editId && <Button variant="outline" onClick={resetForm}><X className="h-4 w-4" /></Button>}
          </div>
        </CardContent>
      </Card>

      {materials.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Seus materiais ({materials.length})</h3>
          {materials.map((m) => {
            const unitPrice = m.quantity_bought > 0 ? m.price_paid / m.quantity_bought : 0;
            return (
              <Card key={m.id} className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">{m.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.quantity_bought} {m.unit} • R$ {m.price_paid.toFixed(2)} • <span className="text-primary font-medium">R$ {unitPrice.toFixed(2)}/{m.unit}</span>
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => startEdit(m)} className="p-2 rounded-md hover:bg-accent transition-colors">
                      <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                    <button onClick={() => handleDelete(m.id)} className="p-2 rounded-md hover:bg-destructive/10 transition-colors">
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {materials.length === 0 && (
        <div className="text-center py-8">
          <Package className="h-10 w-10 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Nenhum material cadastrado ainda</p>
          <p className="text-xs text-muted-foreground/60">Adicione seus materiais para calcular custos</p>
        </div>
      )}
    </div>
  );
};

// ─── New Piece Tab ───
const NewPieceTab = ({ materials, userId, hourlyRate, onSaved }: {
  materials: Material[];
  userId: string;
  hourlyRate: number;
  onSaved: (p: Project) => void;
}) => {
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [selectedMaterials, setSelectedMaterials] = useState<ProjectMaterial[]>([]);
  const [timeMinutes, setTimeMinutes] = useState("");
  const [otherCosts, setOtherCosts] = useState("");
  const [margin, setMargin] = useState("30");
  const [saving, setSaving] = useState(false);

  const addMaterial = () => {
    if (materials.length === 0) { toast.error("Cadastre materiais primeiro"); return; }
    setSelectedMaterials((prev) => [...prev, { material_id: materials[0].id, quantity_used: 1 }]);
  };

  const updateSelected = (idx: number, field: keyof ProjectMaterial, value: any) => {
    setSelectedMaterials((prev) => prev.map((sm, i) => i === idx ? { ...sm, [field]: value } : sm));
  };

  const removeSelected = (idx: number) => {
    setSelectedMaterials((prev) => prev.filter((_, i) => i !== idx));
  };

  // Calculations
  const materialCost = useMemo(() => {
    return selectedMaterials.reduce((sum, sm) => {
      const mat = materials.find((m) => m.id === sm.material_id);
      if (!mat || mat.quantity_bought <= 0) return sum;
      const unitPrice = mat.price_paid / mat.quantity_bought;
      return sum + unitPrice * sm.quantity_used;
    }, 0);
  }, [selectedMaterials, materials]);

  const laborCost = hourlyRate * ((parseFloat(timeMinutes) || 0) / 60);
  const totalCost = materialCost + laborCost + (parseFloat(otherCosts) || 0);
  const marginVal = parseFloat(margin) || 0;
  const suggestedPrice = totalCost * (1 + marginVal / 100);
  const profit = suggestedPrice - totalCost;

  const handleSave = async () => {
    if (!name.trim()) { toast.error("Informe o nome da peça"); return; }
    setSaving(true);
    const { data, error } = await supabase.from("calculator_projects").insert({
      user_id: userId,
      name,
      client_name: client || null,
      time_minutes: parseFloat(timeMinutes) || 0,
      other_costs: parseFloat(otherCosts) || 0,
      profit_margin: marginVal,
      hourly_rate: hourlyRate,
      total_material_cost: materialCost,
      total_labor_cost: laborCost,
      total_cost: totalCost,
      suggested_price: suggestedPrice,
      profit,
    }).select().single();

    if (error) { toast.error("Erro ao salvar"); setSaving(false); return; }

    // Save project materials
    if (selectedMaterials.length > 0) {
      await supabase.from("calculator_project_materials").insert(
        selectedMaterials.map((sm) => ({ project_id: data!.id, material_id: sm.material_id, quantity_used: sm.quantity_used }))
      );
    }

    toast.success("Peça salva com sucesso!");
    onSaved(data as Project);
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Scissors className="h-4 w-4 text-primary" />
            Nova Peça
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Nome do produto" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Cliente (opcional)" value={client} onChange={(e) => setClient(e.target.value)} />

          {/* Materials selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-foreground">Materiais usados</label>
              <Button variant="outline" size="sm" onClick={addMaterial} className="gap-1 text-xs h-8">
                <Plus className="h-3 w-3" /> Adicionar
              </Button>
            </div>
            {selectedMaterials.map((sm, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <select
                  value={sm.material_id}
                  onChange={(e) => updateSelected(idx, "material_id", e.target.value)}
                  className="flex-1 h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (R$ {(m.quantity_bought > 0 ? m.price_paid / m.quantity_bought : 0).toFixed(2)}/{m.unit})
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="Qtd"
                  value={sm.quantity_used}
                  onChange={(e) => updateSelected(idx, "quantity_used", parseFloat(e.target.value) || 0)}
                  className="w-20 h-9 text-xs"
                />
                <button onClick={() => removeSelected(idx)} className="p-1.5 rounded hover:bg-destructive/10">
                  <X className="h-3.5 w-3.5 text-destructive" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Tempo (minutos)</label>
              <Input type="number" value={timeMinutes} onChange={(e) => setTimeMinutes(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Outros custos (R$)</label>
              <Input type="number" step="0.01" value={otherCosts} onChange={(e) => setOtherCosts(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Margem de lucro (%)</label>
            <Input type="number" value={margin} onChange={(e) => setMargin(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Results Card */}
      <Card className="border-primary/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" />
            Resultado
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Custo materiais</span><span className="text-foreground">R$ {materialCost.toFixed(2)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Mão de obra</span><span className="text-foreground">R$ {laborCost.toFixed(2)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Outros custos</span><span className="text-foreground">R$ {(parseFloat(otherCosts) || 0).toFixed(2)}</span></div>
            <div className="border-t border-border my-2" />
            <div className="flex justify-between font-medium"><span className="text-muted-foreground">Custo total</span><span className="text-foreground">R$ {totalCost.toFixed(2)}</span></div>
            <div className="flex justify-between font-bold text-base"><span className="text-primary">Preço sugerido</span><span className="text-primary">R$ {suggestedPrice.toFixed(2)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Lucro</span><span className="text-green-400 font-medium">R$ {profit.toFixed(2)}</span></div>
          </div>
          {hourlyRate <= 0 && (
            <p className="text-xs text-yellow-500 mt-3">⚠ Configure seu valor/hora para incluir mão de obra</p>
          )}
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving} className="w-full gap-2">
        <Save className="h-4 w-4" />
        {saving ? "Salvando..." : "Salvar peça"}
      </Button>
    </div>
  );
};

// ─── History Tab ───
const HistoryTab = ({ projects, setProjects }: { projects: Project[]; setProjects: React.Dispatch<React.SetStateAction<Project[]>> }) => {
  const handleDelete = async (id: string) => {
    await supabase.from("calculator_projects").delete().eq("id", id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    toast.success("Peça removida");
  };

  if (projects.length === 0) {
    return (
      <div className="text-center py-12">
        <TrendingUp className="h-10 w-10 text-muted-foreground/30 mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">Nenhuma peça calculada ainda</p>
        <p className="text-xs text-muted-foreground/60">Calcule sua primeira peça na aba "Nova Peça"</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-muted-foreground">Histórico ({projects.length} peças)</h3>
      {projects.map((p) => (
        <Card key={p.id} className="p-4">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">{p.name}</p>
              {p.client_name && <p className="text-xs text-muted-foreground">Cliente: {p.client_name}</p>}
              <div className="flex flex-wrap gap-3 text-xs mt-2">
                <span className="text-muted-foreground">Custo: <span className="text-foreground font-medium">R$ {p.total_cost.toFixed(2)}</span></span>
                <span className="text-muted-foreground">Preço: <span className="text-primary font-medium">R$ {p.suggested_price.toFixed(2)}</span></span>
                <span className="text-muted-foreground">Lucro: <span className="text-green-400 font-medium">R$ {p.profit.toFixed(2)}</span></span>
              </div>
            </div>
            <button onClick={() => handleDelete(p.id)} className="p-2 rounded-md hover:bg-destructive/10 transition-colors">
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </button>
          </div>
        </Card>
      ))}
    </div>
  );
};

// ─── Hourly Rate Tab ───
const HourlyRateTab = ({ config, setConfig, effectiveRate, userId }: {
  config: HourlyConfig;
  setConfig: React.Dispatch<React.SetStateAction<HourlyConfig>>;
  effectiveRate: number;
  userId: string;
}) => {
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase.from("calculator_hourly_config").upsert({
      user_id: userId,
      desired_salary: config.desired_salary,
      hours_per_day: config.hours_per_day,
      days_per_week: config.days_per_week,
      weeks_per_month: config.weeks_per_month,
      manual_rate: config.manual_rate,
    }, { onConflict: "user_id" });
    if (error) toast.error("Erro ao salvar");
    else toast.success("Valor/hora salvo!");
    setSaving(false);
  };

  const update = (field: keyof HourlyConfig, value: string) => {
    setConfig((prev) => ({ ...prev, [field]: value === "" ? (field === "manual_rate" ? null : 0) : parseFloat(value) }));
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            Calcular valor/hora automaticamente
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground">Salário mensal desejado (R$)</label>
            <Input type="number" step="0.01" value={config.desired_salary || ""} onChange={(e) => update("desired_salary", e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs text-muted-foreground">Horas/dia</label>
              <Input type="number" value={config.hours_per_day || ""} onChange={(e) => update("hours_per_day", e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Dias/semana</label>
              <Input type="number" value={config.days_per_week || ""} onChange={(e) => update("days_per_week", e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Semanas/mês</label>
              <Input type="number" value={config.weeks_per_month || ""} onChange={(e) => update("weeks_per_month", e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-primary" />
            Ou insira manualmente
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div>
            <label className="text-xs text-muted-foreground">Valor por hora manual (R$)</label>
            <Input type="number" step="0.01" value={config.manual_rate ?? ""} onChange={(e) => update("manual_rate", e.target.value)} placeholder="Se preenchido, tem prioridade" />
          </div>
        </CardContent>
      </Card>

      {/* Result */}
      <Card className="border-primary/20">
        <CardContent className="pt-6">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Seu valor por hora</p>
            <p className="text-3xl font-bold text-primary">R$ {effectiveRate.toFixed(2)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {config.manual_rate && config.manual_rate > 0 ? "Valor manual" : "Calculado automaticamente"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving} className="w-full gap-2">
        <Save className="h-4 w-4" />
        {saving ? "Salvando..." : "Salvar configuração"}
      </Button>
    </div>
  );
};

export default CalculatorPage;

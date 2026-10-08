import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { compressImage, LONG_CACHE } from "@/lib/image-upload";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const BUCKET = "course-covers";
const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`;
const BACKUP_KEY = "cover_optimizer_backup";
const TABLES = ["courses", "course_modules", "lessons"] as const;
type TableName = (typeof TABLES)[number];

interface Row {
  table: TableName;
  id: string;
  title: string;
  oldUrl: string;
  oldPath: string;
  oldSize: number;
  oldW: number;
  oldH: number;
  newUrl: string | null;
  newPath: string | null;
  newSize: number | null;
  status: string;
  blob?: File;
}

const fmt = (n: number | null | undefined) =>
  n == null ? "—" : n > 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${Math.round(n / 1024)} KB`;

function toCsv(rows: Row[]) {
  const head = "tabela,coluna,id,url_antiga,caminho_antigo,tamanho_antigo,url_nova,caminho_novo,tamanho_novo,status";
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [head, ...rows.map((r) =>
    [r.table, "cover_image", r.id, r.oldUrl, r.oldPath, r.oldSize, r.newUrl, r.newPath, r.newSize, r.status].map(esc).join(",")
  )].join("\n");
}

function download(name: string, content: string, type = "text/csv") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
}

async function dims(blob: Blob) {
  const b = await createImageBitmap(blob);
  return { w: b.width, h: b.height };
}

const AdminCoverOptimizer = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"idle" | "dry" | "done">("idle");
  const [blocking, setBlocking] = useState<string[]>([]);
  const [progress, setProgress] = useState("");

  const update = (list: Row[]) => setRows([...list]);

  const runDryRun = async () => {
    setBusy(true); setBlocking([]);
    const list: Row[] = [];
    const errors: string[] = [];
    for (const table of TABLES) {
      const { data, error } = await supabase.from(table).select("id,title,cover_image").like("cover_image", `%${PUBLIC_PREFIX}%`);
      if (error) { errors.push(`Erro lendo ${table}: ${error.message}`); continue; }
      for (const r of data || []) {
        const url = r.cover_image as string;
        list.push({ table, id: r.id, title: r.title, oldUrl: url, oldPath: url.split(PUBLIC_PREFIX)[1], oldSize: 0, oldW: 0, oldH: 0, newUrl: null, newPath: null, newSize: null, status: "pendente" });
      }
    }
    const urlCount = new Map<string, number>();
    list.forEach((r) => urlCount.set(r.oldUrl, (urlCount.get(r.oldUrl) || 0) + 1));

    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      setProgress(`Analisando ${i + 1}/${list.length}`);
      try {
        const res = await fetch(r.oldUrl);
        if (!res.ok) { r.status = `ERRO: HTTP ${res.status}`; errors.push(`${r.table}/${r.id}: HTTP ${res.status}`); continue; }
        const blob = await res.blob();
        r.oldSize = blob.size;
        const d = await dims(blob).catch(() => null);
        if (!d) { r.status = "ERRO: imagem corrompida"; errors.push(`${r.table}/${r.id}: corrompida`); continue; }
        r.oldW = d.w; r.oldH = d.h;
        const file = new File([blob], r.oldPath.split("/").pop() || "img", { type: blob.type });
        const opt = await compressImage(file, 1200, 0.82);
        if (opt === file || opt.type !== "image/webp" || opt.size >= blob.size) {
          r.status = "ignorado (já otimizado)";
        } else {
          r.blob = opt; r.newSize = opt.size;
          r.status = (urlCount.get(r.oldUrl) || 0) > 1 ? "pronto (URL compartilhada)" : "pronto";
        }
      } catch (e: any) {
        r.status = `ERRO: ${e.message}`; errors.push(`${r.table}/${r.id}: ${e.message}`);
      }
      update(list);
    }
    setRows(list); setBlocking(errors); setPhase("dry"); setProgress(""); setBusy(false);
  };

  const execute = async () => {
    if (blocking.length) return;
    if (!confirm("Enviar os WebP, validar cada um e só então atualizar as capas no banco?")) return;
    setBusy(true);
    const list = [...rows];
    const ts = Date.now();
    // 1) Upload + validate (one upload per unique old URL)
    const uploaded = new Map<string, { url: string; path: string; size: number }>();
    const todo = list.filter((r) => r.blob);
    for (let i = 0; i < todo.length; i++) {
      const r = todo[i];
      setProgress(`Enviando/validando ${i + 1}/${todo.length}`);
      const cached = uploaded.get(r.oldUrl);
      if (cached) { r.newUrl = cached.url; r.newPath = cached.path; r.status = "validado"; continue; }
      const base = r.oldPath.replace(/\.[^.]+$/, "").replace(/^.*\//, "");
      const path = `optimized/${base}-v2-${ts}.webp`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, r.blob!, { cacheControl: LONG_CACHE, contentType: "image/webp", upsert: false });
      if (error) { r.status = `ERRO upload: ${error.message}`; update(list); continue; }
      const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      try {
        const res = await fetch(url, { cache: "no-store" });
        const ct = res.headers.get("content-type") || "";
        const b = await res.blob();
        const d = await dims(b);
        const ratioOk = Math.abs(d.w / d.h - r.oldW / r.oldH) < 0.02;
        if (!res.ok || !ct.includes("image/webp") || b.size === 0 || b.size >= r.oldSize || !ratioOk) {
          r.status = `ERRO validação (http ${res.status}, ${ct}, ${b.size}B, proporção ${ratioOk ? "ok" : "divergente"})`;
        } else {
          r.newUrl = url; r.newPath = path; r.newSize = b.size; r.status = "validado";
          uploaded.set(r.oldUrl, { url, path, size: b.size });
        }
      } catch (e: any) { r.status = `ERRO validação: ${e.message}`; }
      update(list);
    }
    const failed = list.filter((r) => r.status.startsWith("ERRO"));
    if (failed.length) {
      setRows(list); setBusy(false); setProgress("");
      download(`covers_backup_${ts}.csv`, toCsv(list));
      toast.error(`${failed.length} falhas na validação — banco NÃO foi alterado.`);
      return;
    }
    // 2) Backup before DB changes
    const backup = list.filter((r) => r.status === "validado").map(({ blob, ...r }) => r);
    localStorage.setItem(BACKUP_KEY, JSON.stringify(backup));
    download(`covers_backup_${ts}.csv`, toCsv(list));
    download(`covers_rollback_${ts}.json`, JSON.stringify(backup, null, 2), "application/json");
    await supabase.storage.from(BUCKET).upload(`optimized/_backup-${ts}.json`, new Blob([JSON.stringify(backup)], { type: "application/json" }), { contentType: "application/json", upsert: false });
    // 3) Update only cover_image, only where it still has the old URL
    for (const r of list.filter((x) => x.status === "validado")) {
      const { error, data } = await supabase.from(r.table).update({ cover_image: r.newUrl }).eq("id", r.id).eq("cover_image", r.oldUrl).select("id");
      r.status = error ? `ERRO banco: ${error.message}` : data?.length ? "migrado" : "não alterado (URL mudou)";
      update(list);
    }
    setRows(list); setPhase("done"); setBusy(false); setProgress("");
    toast.success("Migração concluída. Originais preservados.");
  };

  const rollback = async (source?: Row[]) => {
    const backup: Row[] = source || JSON.parse(localStorage.getItem(BACKUP_KEY) || "[]");
    if (!backup.length) { toast.error("Nenhum backup encontrado"); return; }
    if (!confirm(`Restaurar ${backup.length} URLs antigas?`)) return;
    setBusy(true);
    let ok = 0;
    for (const r of backup) {
      const { error, data } = await supabase.from(r.table).update({ cover_image: r.oldUrl }).eq("id", r.id).eq("cover_image", r.newUrl!).select("id");
      if (!error && data?.length) ok++;
    }
    setBusy(false);
    toast.success(`Rollback: ${ok}/${backup.length} restauradas`);
  };

  const rollbackFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) rollback(JSON.parse(await f.text()));
  };

  const ready = rows.filter((r) => r.blob);
  const before = ready.reduce((s, r) => s + r.oldSize, 0);
  const after = ready.reduce((s, r) => s + (r.newSize || 0), 0);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold text-foreground">Otimizar capas</h1>
      <p className="text-sm text-muted-foreground">
        Converte capas para WebP (máx. 1200px, qualidade 0.82), envia com nomes novos em <code>optimized/</code> e cache de 1 ano.
        Os arquivos originais nunca são apagados nem sobrescritos.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={runDryRun} disabled={busy}>1. Simulação (dry-run)</Button>
        <Button onClick={execute} disabled={busy || phase !== "dry" || blocking.length > 0 || !ready.length}>2. Executar migração</Button>
        <Button variant="outline" onClick={() => download("covers_backup.csv", toCsv(rows))} disabled={!rows.length}>Baixar CSV</Button>
        <Button variant="outline" onClick={() => rollback()} disabled={busy}>Rollback (último backup)</Button>
        <label className="inline-flex items-center text-sm border border-border rounded-md px-3 cursor-pointer">
          Rollback de arquivo JSON
          <input type="file" accept="application/json" className="hidden" onChange={rollbackFromFile} />
        </label>
      </div>
      {progress && <p className="text-sm text-primary">{progress}</p>}
      {blocking.length > 0 && (
        <div className="border border-destructive rounded-lg p-3 text-sm text-destructive">
          <p className="font-medium">Inconsistências encontradas — execução bloqueada:</p>
          <ul className="list-disc pl-5">{blocking.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      )}
      {rows.length > 0 && (
        <div className="text-sm text-foreground space-y-1">
          <p>Referências: {rows.length} · A converter: {ready.length} · Ignoradas: {rows.length - ready.length}</p>
          <p>Antes: {fmt(before)} · Depois: {fmt(after)} · Economia: {before ? Math.round((1 - after / before) * 100) : 0}%</p>
        </div>
      )}
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.table + r.id} className="flex items-center gap-3 bg-card border border-border rounded-lg p-2 text-xs">
            <img src={r.oldUrl} alt="" loading="lazy" className="h-12 w-20 object-cover rounded" />
            {r.blob && <img src={URL.createObjectURL(r.blob)} alt="" className="h-12 w-20 object-cover rounded" />}
            <div className="flex-1 min-w-0">
              <p className="truncate text-foreground">{r.table} · {r.title}</p>
              <p className="text-muted-foreground">{r.oldW}×{r.oldH} · {fmt(r.oldSize)} → {fmt(r.newSize)}</p>
            </div>
            <span className={r.status.startsWith("ERRO") ? "text-destructive" : "text-muted-foreground"}>{r.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminCoverOptimizer;

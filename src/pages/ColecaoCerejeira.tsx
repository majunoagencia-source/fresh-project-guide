import { ArrowLeft, Download, Check, Sparkles, Package, AlertTriangle, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import coverImage from "@/assets/colecao-cerejeira.webp";

const getYouTubeEmbedUrl = (url: string) => {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/watch\?v=)([^&]+)/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : url;
};

const ColecaoCerejeira = () => {
  const artesItems = ["Capa", "Contracapa", "Guarda"];
  const orgItems = ["Versículo", "Tema da pregação", "Espaço para esboço da mensagem"];

  const aulas = [
    { title: "Como usar o arquivo", url: "https://youtu.be/YI8zqk0Eu1E" },
    { title: "Encadernação do caderno", url: "https://youtu.be/TptIpaU9Oy0" },
  ];

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center justify-between px-4 py-3 max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            <Link to="/"><Button variant="ghost" size="icon" className="h-8 w-8"><ArrowLeft className="h-4 w-4" /></Button></Link>
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold text-foreground text-sm">Coleção Cerejeira</span>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-3xl mx-auto space-y-6">
        {/* Cover */}
        <div className="rounded-2xl overflow-hidden border border-border bg-card">
          <div className="relative">
            <img src={coverImage} alt="Coleção Cerejeira – Rei dos Reis" className="w-full object-contain max-h-[400px] mx-auto" />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
          </div>
          <div className="p-5 -mt-8 relative">
            <span className="inline-block text-[10px] font-medium bg-primary/90 text-primary-foreground px-3 py-1 rounded-full mb-3">Coleção Completa</span>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground leading-tight">Caderno de Pregações – Rei dos Reis</h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">Um material versátil que também pode ser utilizado como capa de Bíblia, devocionais e agendas.</p>
            <p className="text-xs text-muted-foreground mt-2">Pensado especialmente para artesãs que desejam produzir um material cristão masculino, elegante e com alto valor percebido. Perfeito para pastores, líderes, pregadores e também para quem está iniciando no ministério.</p>
          </div>
        </div>

        {/* O que está incluído */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4"><Package className="h-4 w-4 text-primary" />O que está incluído</h2>
          <p className="text-xs text-muted-foreground mb-3">3 opções de miolo A5 prontas para impressão.</p>
          <p className="text-xs font-medium text-foreground mb-2">Artes completas para:</p>
          <div className="space-y-2 mb-4">
            {artesItems.map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0"><Check className="h-3 w-3 text-primary" /></div>
                <p className="text-sm text-foreground/90">{item}</p>
              </div>
            ))}
          </div>
          <p className="text-xs font-medium text-foreground mb-2">Organização interna com:</p>
          <div className="space-y-2 mb-4">
            {orgItems.map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0"><Check className="h-3 w-3 text-primary" /></div>
                <p className="text-sm text-foreground/90">{item}</p>
              </div>
            ))}
          </div>
          <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
            <p className="text-xs text-foreground/90">Também inclui uma página especial: <strong className="text-primary">Carta do Pai ao Filho</strong></p>
          </div>
        </div>

        {/* Observação */}
        <div className="bg-card rounded-xl border border-primary/20 p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-3"><AlertTriangle className="h-4 w-4 text-primary" />Observação Importante</h2>
          <p className="text-sm text-foreground/90">Existe também uma agenda de bolsa utilizando essa mesma arte.</p>
          <p className="text-xs text-muted-foreground mt-2">Você pode aproveitar o material para criar kits completos e aumentar o valor dos seus produtos.</p>
        </div>

        {/* Download */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2"><Download className="h-4 w-4 text-primary" />Download dos Arquivos</h2>
          <a href="https://drive.google.com/drive/folders/1e6afm06DkHd-CDKY3XNK8syJmSBD2frF" target="_blank" rel="noopener noreferrer">
            <Button className="w-full h-12 text-sm gap-2"><Download className="h-4 w-4" />Baixar arquivos da coleção</Button>
          </a>
        </div>

        {/* Vídeo Aulas */}
        {aulas.map((aula, i) => (
          <div key={i} className="bg-card rounded-xl border border-border p-5 space-y-4">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2"><Play className="h-4 w-4 text-primary" />Aula {i + 1}</h2>
            <p className="text-sm font-medium text-foreground">{aula.title}</p>
            <div className="relative w-full aspect-video rounded-lg overflow-hidden border border-border">
              <iframe src={getYouTubeEmbedUrl(aula.url)} title={aula.title} className="absolute inset-0 w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            </div>
          </div>
        ))}
      </main>
    </div>
  );
};

export default ColecaoCerejeira;

import { ArrowLeft, Download, Check, Sparkles, Package, Heart, ExternalLink, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import coverImage from "@/assets/caixinha-mana-diario.webp";

const getYouTubeEmbedUrl = (url: string) => {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/watch\?v=)([^&]+)/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : url;
};

const CaixinhaManaDiario = () => {
  const cardItems = ["Frase inspiradora", "Versículo bíblico"];
  const useItems = ["Kits devocionais", "Caixinhas presenteáveis", "Brindes personalizados com propósito"];
  const aulas = [
    { title: "Passo a passo da caixinha", url: "https://youtu.be/xCbMFdeBf-Y" },
    { title: "Montagem dos cartões", url: "https://youtu.be/kyGL2E413B0" },
  ];

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center justify-between px-4 py-3 max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            <Link to="/"><Button variant="ghost" size="icon" className="h-8 w-8"><ArrowLeft className="h-4 w-4" /></Button></Link>
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold text-foreground text-sm">Caixinha Devocional</span>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-3xl mx-auto space-y-6">
        {/* Cover */}
        <div className="rounded-2xl overflow-hidden border border-border bg-card">
          <div className="relative">
            <img src={coverImage} alt="Caixinha Devocional – Maná Diário" className="w-full object-contain max-h-[400px] mx-auto" />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
          </div>
          <div className="p-5 -mt-8 relative">
            <span className="inline-block text-[10px] font-medium bg-primary/90 text-primary-foreground px-3 py-1 rounded-full mb-3">Material Devocional</span>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground leading-tight">Caixinha Devocional – Maná Diário</h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">Um material cristão delicado e inspirador, ideal para criar produtos com propósito e significado.</p>
            <p className="text-xs text-muted-foreground mt-2">O arquivo contém 50 cartões devocionais com frases "Hoje eu escolho…" acompanhadas de versículos bíblicos fortes, pensados para tocar e edificar vidas.</p>
          </div>
        </div>

        {/* O que está incluído */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4"><Package className="h-4 w-4 text-primary" />O que está incluído</h2>
          <p className="text-xs text-muted-foreground mb-3">Arquivo com 50 cartões cristãos devocionais.</p>
          <p className="text-xs font-medium text-foreground mb-2">Cada cartão contém:</p>
          <div className="space-y-2 mb-4">
            {cardItems.map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0"><Check className="h-3 w-3 text-primary" /></div>
                <p className="text-sm text-foreground/90">{item}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Perfeitos para criar kits devocionais criativos e presentes cheios de significado.</p>
        </div>

        {/* Indicação de Uso */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4"><Heart className="h-4 w-4 text-primary" />Indicação de Uso</h2>
          <p className="text-xs text-muted-foreground mb-3">Este material é ideal para:</p>
          <div className="space-y-2 mb-4">
            {useItems.map((item, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0"><Check className="h-3 w-3 text-primary" /></div>
                <p className="text-sm text-foreground/90">{item}</p>
              </div>
            ))}
          </div>
          <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
            <p className="text-xs text-foreground/90">Também é um excelente produto para <strong className="text-primary">pronta entrega</strong>.</p>
            <p className="text-xs text-muted-foreground mt-1">Um tipo de material que vende o ano inteiro e encanta qualquer cliente.</p>
          </div>
        </div>

        {/* Download */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2"><Download className="h-4 w-4 text-primary" />Download dos Arquivos</h2>
          <a href="https://drive.google.com/drive/folders/1scXLRE7KQ591X9FASLY8EimggDFI9kUl" target="_blank" rel="noopener noreferrer">
            <Button className="w-full h-12 text-sm gap-2"><Download className="h-4 w-4" />Baixar arquivos</Button>
          </a>
        </div>

        {/* Editar no Canva */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2"><ExternalLink className="h-4 w-4 text-primary" />Editar no Canva</h2>
          <a href="https://www.canva.com/design/DAGmO4N8DDM/preYLTPLQD8NU_pxJs8MHA/view?utm_content=DAGmO4N8DDM&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview" target="_blank" rel="noopener noreferrer">
            <Button variant="outline" className="w-full h-12 text-sm gap-2"><ExternalLink className="h-4 w-4" />Editar no Canva</Button>
          </a>
          <p className="text-xs text-muted-foreground">Mesmo que você não tenha Canva Pro, será possível acessar e personalizar o material.</p>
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

export default CaixinhaManaDiario;

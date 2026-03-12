import { ArrowLeft, Download, Check, Sparkles, Package, Ruler, Clock, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import coverImage from "@/assets/colecao-florescer.webp";

const ColecaoFlorescer = () => {
  const kitItems = [
    "Arte do caderno de anotações",
    "2 opções de miolo",
    "Chaveiro",
    "Caixinha para presentear",
  ];

  const getYouTubeEmbedUrl = (url: string) => {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/watch\?v=)([^&]+)/);
    return match ? `https://www.youtube.com/embed/${match[1]}` : url;
  };

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center justify-between px-4 py-3 max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold text-foreground text-sm">Coleção Florescer</span>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-3xl mx-auto space-y-6">
        {/* Cover */}
        <div className="rounded-2xl overflow-hidden border border-border bg-card">
          <div className="relative">
            <img src={coverImage} alt="Coleção Florescer – Dia da Mulher" className="w-full object-contain max-h-[400px] mx-auto" />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
          </div>
          <div className="p-5 -mt-8 relative">
            <span className="inline-block text-[10px] font-medium bg-primary/90 text-primary-foreground px-3 py-1 rounded-full mb-3">
              Edição Dia da Mulher
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground leading-tight">
              Coleção Florescer
            </h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Uma coleção delicada e cheia de significado, ideal para criar lembrancinhas criativas e produtos personalizados com alto valor percebido.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Perfeito para presentear, vender ou utilizar em eventos especiais.
            </p>
          </div>
        </div>

        {/* Detalhes do Arquivo */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-primary" />
            Detalhes do Arquivo
          </h2>
          <p className="text-sm text-foreground/90">Arquivo digital 100% pronto para imprimir.</p>
          <p className="text-xs text-muted-foreground mt-1">Este material não é editável.</p>
        </div>

        {/* O que está incluído */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-2">
            <Package className="h-4 w-4 text-primary" />
            O que está incluído
          </h2>
          <p className="text-xs text-muted-foreground mb-4">4 kits completos, cada um com artes diferentes. Cada kit inclui:</p>
          <div className="space-y-3">
            {kitItems.map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Check className="h-3 w-3 text-primary" />
                </div>
                <p className="text-sm text-foreground/90">{item}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Tamanho */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-3">
            <Ruler className="h-4 w-4 text-primary" />
            Tamanho Final do Caderno
          </h2>
          <p className="text-lg font-semibold text-primary">19,5 cm x 11,5 cm</p>
        </div>

        {/* Download */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" />
            Download dos Arquivos
          </h2>
          <a href="https://drive.google.com/drive/folders/1mF6Ss6mXjEXM_LvxWDPR9zgsFFLj5ujY" target="_blank" rel="noopener noreferrer">
            <Button className="w-full h-12 text-sm gap-2">
              <Download className="h-4 w-4" />
              Baixar arquivos da coleção
            </Button>
          </a>
        </div>

        {/* Vídeo Aula */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Play className="h-4 w-4 text-primary" />
            Vídeo Aula
          </h2>
          <p className="text-sm font-medium text-foreground">Montagem do Caderno – Coleção Florescer</p>
          <div className="relative w-full aspect-video rounded-lg overflow-hidden border border-border">
            <iframe
              src={getYouTubeEmbedUrl("https://youtu.be/Y-m2Nh1eBlM")}
              title="Montagem do Caderno – Coleção Florescer"
              className="absolute inset-0 w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>

        {/* Aula Em Breve */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-primary" />
            Próxima Aula
          </h2>
          <div className="rounded-lg border border-border p-4 bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                <Clock className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Montagem da Caixinha</p>
                <span className="inline-block text-[10px] font-medium bg-secondary/30 text-secondary-foreground px-2 py-0.5 rounded-full mt-1">
                  Em breve
                </span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              A aula ensinando a montagem da caixinha será liberada em breve.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ColecaoFlorescer;

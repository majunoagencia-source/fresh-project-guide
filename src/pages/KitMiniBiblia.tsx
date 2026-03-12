import { ArrowLeft, Download, Palette, AlertTriangle, Check, Gift, Sparkles, Package } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import coverImage from "@/assets/kit-mini-biblia.webp";

const KitMiniBiblia = () => {
  const kitItems = [
    "Capa",
    "Miolo",
    "Guarda",
    "Sacolinha",
    "Pergaminhos",
  ];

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
            <span className="font-semibold text-foreground text-sm">Mini Bíblia</span>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-3xl mx-auto space-y-6">
        {/* Cover */}
        <div className="rounded-2xl overflow-hidden border border-border bg-card">
          <div className="relative">
            <img src={coverImage} alt="Mini Bíblia – Mulher de Provérbios" className="w-full object-contain max-h-[400px] mx-auto" />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
          </div>
          <div className="p-5 -mt-8 relative">
            <span className="inline-block text-[10px] font-medium bg-primary/90 text-primary-foreground px-3 py-1 rounded-full mb-3">
              Edição Dia da Mulher
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground leading-tight">
              Mini Bíblia – Mulher de Provérbios
            </h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Uma opção perfeita para lembrancinhas delicadas, cheias de significado e com alto valor percebido.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Ideal para datas especiais como o Dia da Mulher, eventos cristãos, lembrancinhas de igreja e presentes personalizados.
            </p>
          </div>
        </div>

        {/* O que está incluído */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-2">
            <Package className="h-4 w-4 text-primary" />
            O que está incluído
          </h2>
          <p className="text-xs text-muted-foreground mb-4">São 3 kits completos, cada um contendo:</p>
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
          <p className="text-xs text-muted-foreground mt-4">
            Tudo pensado para facilitar sua produção e permitir criar peças lindas, delicadas e com propósito.
          </p>
        </div>

        {/* Informações Importantes */}
        <div className="bg-card rounded-xl border border-primary/20 p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-primary" />
            Informações Importantes
          </h2>
          <p className="text-sm text-foreground/90">
            Antes de iniciar a montagem, leia atentamente as instruções da ficha técnica do material.
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            Isso garantirá que o processo de impressão e montagem seja feito corretamente.
          </p>
          <div className="mt-3 p-3 rounded-lg bg-muted/50 border border-border">
            <p className="text-xs text-muted-foreground">
              <strong className="text-foreground">Observação:</strong> Este kit não possui vídeo aula de montagem.
            </p>
          </div>
        </div>

        {/* Download */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" />
            Download dos Arquivos
          </h2>
          <a href="https://drive.google.com/drive/folders/14KReA3F7AILtpE-CmqpqpmLTKcEGeh4y" target="_blank" rel="noopener noreferrer">
            <Button className="w-full h-12 text-sm gap-2">
              <Download className="h-4 w-4" />
              Baixar arquivos do kit
            </Button>
          </a>
        </div>

        {/* Canva */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary" />
            Editar no Canva
          </h2>
          <a href="https://www.canva.com/design/DAHAMqCaCL4/c-PV5htxNBHFzJk1v6UrbA/view?utm_content=DAHAMqCaCL4&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview" target="_blank" rel="noopener noreferrer">
            <Button variant="outline" className="w-full h-12 text-sm gap-2 border-primary/30 text-primary hover:bg-primary/10">
              <Palette className="h-4 w-4" />
              Editar no Canva
            </Button>
          </a>
          <p className="text-xs text-muted-foreground text-center">
            Você pode personalizar o material diretamente no Canva.
          </p>
        </div>
      </main>
    </div>
  );
};

export default KitMiniBiblia;

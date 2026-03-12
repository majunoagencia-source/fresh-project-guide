import { ArrowLeft, Download, Palette, Clock, BookOpen, Check, Gift, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import coverImage from "@/assets/kit-agenda-crista.webp";

const KitAgendaCrista = () => {
  const kitItems = [
    "Arquivo digital completo da agenda",
    "Artes da capa",
    "Miolo completo da agenda",
    "Molde da caixa",
    "Lista de materiais",
    "Caixa personalizada para agenda",
  ];

  const details = [
    "Agenda datada – Ano 2026",
    "1 versículo bíblico por página",
    "Planejamento diário com horários de 30 em 30 minutos",
    "Planejamento financeiro mês a mês",
  ];

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center justify-between px-4 py-3 max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold text-foreground text-sm">Kit Agenda Cristã</span>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-3xl mx-auto space-y-6">
        {/* Cover */}
        <div className="rounded-2xl overflow-hidden border border-border bg-card">
          <div className="relative">
            <img
              src={coverImage}
              alt="Kit Agenda Cristã – Filha do Rei"
              className="w-full object-contain max-h-[400px] mx-auto"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
          </div>
          <div className="p-5 -mt-8 relative">
            <span className="inline-block text-[10px] font-medium bg-primary/90 text-primary-foreground px-3 py-1 rounded-full mb-3">
              Kit Completo
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground leading-tight">
              KIT AGENDA CRISTÃ – FILHA DO REI
            </h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Agenda Cristã 2026 com Planejamento Financeiro. Delicada e inspiradora, ideal para organização diária com propósito e fé.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Essa agenda foi criada para ajudar no dia a dia espiritual e financeiro, trazendo organização e inspiração em cada página.
            </p>
          </div>
        </div>

        {/* Detalhes */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4">
            <BookOpen className="h-4 w-4 text-primary" />
            Detalhes da Agenda
          </h2>
          <div className="space-y-3">
            {details.map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="h-5 w-5 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Check className="h-3 w-3 text-primary" />
                </div>
                <p className="text-sm text-foreground/90">{item}</p>
              </div>
            ))}
          </div>
        </div>

        {/* O que está incluído */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4">
            <Sparkles className="h-4 w-4 text-primary" />
            O que está incluído no Kit
          </h2>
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
          {/* Bônus */}
          <div className="mt-4 p-3 rounded-lg bg-primary/10 border border-primary/20">
            <div className="flex items-center gap-2 mb-1">
              <Gift className="h-4 w-4 text-primary" />
              <span className="text-xs font-bold text-primary">Bônus</span>
            </div>
            <p className="text-sm text-foreground/90">Marca-páginas</p>
          </div>
        </div>

        {/* Download */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" />
            Download dos Arquivos
          </h2>
          <a
            href="https://drive.google.com/drive/folders/1wnzo8l22kwc008b9wVO4TXwmzl5jXFbh"
            target="_blank"
            rel="noopener noreferrer"
          >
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
          <a
            href="https://www.canva.com/design/DAHCo0MBn_s/4T2Cl9qrcbSIuovIh7Ev9A/view?utm_content=DAHCo0MBn_s&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" className="w-full h-12 text-sm gap-2 border-primary/30 text-primary hover:bg-primary/10">
              <Palette className="h-4 w-4" />
              Editar no Canva
            </Button>
          </a>
          <p className="text-xs text-muted-foreground text-center">
            Mesmo que você não tenha Canva Pro, será possível acessar o arquivo.
          </p>
        </div>

        {/* Vídeo Aula */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4">
            <BookOpen className="h-4 w-4 text-primary" />
            Vídeo Aula
          </h2>
          <div className="rounded-lg border border-border p-4 bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                <Clock className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Montagem da Caixinha da Agenda</p>
                <span className="inline-block text-[10px] font-medium bg-secondary/30 text-secondary-foreground px-2 py-0.5 rounded-full mt-1">
                  Em breve
                </span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              A aula de montagem da caixinha será liberada em breve.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default KitAgendaCrista;

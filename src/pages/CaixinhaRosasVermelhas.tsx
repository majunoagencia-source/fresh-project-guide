import { ArrowLeft, Download, Check, Sparkles, Package, Heart, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import coverImage from "@/assets/caixinha-rosas-vermelhas.webp";

const CaixinhaRosasVermelhas = () => {
  const cardItems = ["Frase inspiradora", "Versículo bíblico"];
  const useItems = ["Kits devocionais femininos", "Presentes românticos", "Brindes personalizados com propósito"];

  return (
    <div className="min-h-screen bg-background pb-24 lg:pb-8">
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="flex items-center justify-between px-4 py-3 max-w-3xl mx-auto">
          <div className="flex items-center gap-2">
            <Link to="/"><Button variant="ghost" size="icon" className="h-8 w-8"><ArrowLeft className="h-4 w-4" /></Button></Link>
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold text-foreground text-sm">Rosas Vermelhas</span>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-3xl mx-auto space-y-6">
        {/* Cover */}
        <div className="rounded-2xl overflow-hidden border border-border bg-card">
          <div className="relative">
            <img src={coverImage} alt="Caixinha Devocional – Rosas Vermelhas" className="w-full object-contain max-h-[400px] mx-auto" />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent" />
          </div>
          <div className="p-5 -mt-8 relative">
            <span className="inline-block text-[10px] font-medium bg-primary/90 text-primary-foreground px-3 py-1 rounded-full mb-3">Material Devocional</span>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground leading-tight">Caixinha Devocional – Rosas Vermelhas</h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">Um material cristão delicado, amável e cheio de significado, ideal para criar produtos personalizados com propósito.</p>
            <p className="text-xs text-muted-foreground mt-2">O arquivo contém 50 cartões devocionais com frases "Hoje eu escolho…" acompanhadas de versículos bíblicos impactantes, em uma versão com rosas vermelhas, perfeita para encantar clientes que buscam algo especial e marcante.</p>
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
          <p className="text-xs text-muted-foreground">Um material delicado, elegante e com alto valor percebido.</p>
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
            <p className="text-xs text-muted-foreground mt-1">Vende o ano inteiro e encanta clientes que procuram algo especial e cheio de significado.</p>
          </div>
        </div>

        {/* Download */}
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2"><Download className="h-4 w-4 text-primary" />Download dos Arquivos</h2>
          <a href="https://drive.google.com/drive/folders/14R3e69nunuhxwa7EJY4sW7py5VnniXue" target="_blank" rel="noopener noreferrer">
            <Button className="w-full h-12 text-sm gap-2"><Download className="h-4 w-4" />Baixar arquivos</Button>
          </a>
        </div>

        {/* Vídeo Aula – Em breve */}
        <div className="bg-card rounded-xl border border-border p-5">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4"><Clock className="h-4 w-4 text-primary" />Vídeo Aula</h2>
          <div className="rounded-lg border border-border p-4 bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                <Clock className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Passo a passo da caixinha</p>
                <span className="inline-block text-[10px] font-medium bg-secondary/30 text-secondary-foreground px-2 py-0.5 rounded-full mt-1">Em breve</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-3">Link da aula será adicionado em breve.</p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default CaixinhaRosasVermelhas;

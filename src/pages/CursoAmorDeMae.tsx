import kitImage from "@/assets/amor-de-mae-kit.png";
import { Gift, CheckCircle2, Sparkles, Clock } from "lucide-react";

const CursoAmorDeMae = () => {
  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(180deg, #FDF2F8 0%, #FDEEF5 40%, #F9E8EF 100%)" }}>
      {/* Hero Banner */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-20" style={{ background: "radial-gradient(circle at 20% 50%, #F9A8D4, transparent 50%), radial-gradient(circle at 80% 50%, #FBCFE8, transparent 50%)" }} />
        <div className="relative max-w-3xl mx-auto px-4 pt-10 pb-6 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold mb-4" style={{ background: "rgba(244,114,182,0.15)", color: "#BE185D" }}>
            <Clock className="h-4 w-4" />
            AULAS SERÃO LIBERADAS AMANHÃ
          </div>
          <h1 className="text-3xl md:text-4xl font-bold mb-2" style={{ color: "#831843", fontFamily: "'Georgia', serif" }}>
            🎁 Curso Do Papel ao Lucro
          </h1>
          <p className="text-xl md:text-2xl font-semibold" style={{ color: "#9D174D", fontFamily: "'Georgia', serif" }}>
            Coleção Amor de Mãe
          </p>
          <p className="mt-3 text-base" style={{ color: "#6B2149" }}>
            Transforme papel em renda — mesmo começando do zero
          </p>
        </div>
      </div>

      {/* Product Image */}
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="rounded-3xl overflow-hidden shadow-2xl" style={{ boxShadow: "0 25px 60px rgba(190, 24, 93, 0.2)" }}>
          <img src={kitImage} alt="Kit Amor de Mãe Lucrativo — 10 itens artesanais para Dia das Mães" className="w-full h-auto" />
        </div>
      </div>

      {/* Agora é com você */}
      <div className="max-w-2xl mx-auto px-4 pt-4 pb-2 text-center">
        <p className="text-lg font-semibold" style={{ color: "#831843" }}>
          Agora é com você 👇🏽
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Versão Padrão */}
        <div className="rounded-2xl p-6 relative" style={{ background: "#fff", border: "2px solid #FBCFE8", boxShadow: "0 10px 30px rgba(190,24,93,0.08)" }}>
          <div className="flex items-start gap-3 mb-4">
            <Gift className="h-6 w-6 shrink-0 mt-1" style={{ color: "#EC4899" }} />
            <div>
              <h2 className="text-xl font-bold" style={{ color: "#831843" }}>Versão Padrão</h2>
              <p className="text-sm mt-1" style={{ color: "#9D174D" }}>Curso Lucrativo Amor de Mãe versão Básica (PDF)</p>
            </div>
          </div>
          <ul className="space-y-2 mb-5">
            {["PDF dos 10 itens diferentes", "Moldes prontos", "Listas de materiais", "Imagens para divulgação", "Vídeo aulas completas"].map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm" style={{ color: "#6B2149" }}>
                <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "#EC4899" }} />
                {item}
              </li>
            ))}
          </ul>
          <div className="text-center mb-4">
            <span className="text-3xl font-bold" style={{ color: "#831843" }}>R$ 24,90</span>
          </div>
          <a
            href="https://mpago.la/1yVUBEJ"
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full text-center py-3.5 rounded-xl font-semibold text-base transition-transform hover:scale-[1.02] active:scale-[0.98]"
            style={{ background: "linear-gradient(135deg, #EC4899, #F472B6)", color: "#fff", boxShadow: "0 6px 20px rgba(236,72,153,0.3)" }}
          >
            Acesse o link para pagar
          </a>
        </div>

        {/* Versão Completa */}
        <div className="rounded-2xl p-6 relative" style={{ background: "linear-gradient(135deg, #FDF2F8, #FCE7F3)", border: "2px solid #F9A8D4", boxShadow: "0 15px 40px rgba(190,24,93,0.15)" }}>
          <div className="absolute -top-3 right-4 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1" style={{ background: "#EC4899", color: "#fff" }}>
            <Sparkles className="h-3 w-3" /> MAIS COMPLETO
          </div>
          <div className="flex items-start gap-3 mb-4">
            <Gift className="h-6 w-6 shrink-0 mt-1" style={{ color: "#BE185D" }} />
            <div>
              <h2 className="text-xl font-bold" style={{ color: "#831843" }}>Versão COMPLETA</h2>
              <p className="text-sm mt-1" style={{ color: "#9D174D" }}>Editável no Canva + 120 figurinhas</p>
            </div>
          </div>
          <ul className="space-y-2 mb-5">
            {["Tudo da versão padrão", "Arquivos editáveis no Canva", "120 figurinhas exclusivas", "Personalização total dos produtos", "Suporte e atualizações"].map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm" style={{ color: "#6B2149" }}>
                <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "#BE185D" }} />
                {item}
              </li>
            ))}
          </ul>
          <div className="text-center mb-4">
            <span className="text-3xl font-bold" style={{ color: "#831843" }}>R$ 34,90</span>
          </div>
          <a
            href="https://mpago.la/1WYBXkd"
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full text-center py-3.5 rounded-xl font-semibold text-base transition-transform hover:scale-[1.02] active:scale-[0.98]"
            style={{ background: "linear-gradient(135deg, #BE185D, #EC4899)", color: "#fff", boxShadow: "0 6px 20px rgba(190,24,93,0.35)" }}
          >
            Acesse o link para pagar
          </a>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center pb-10 pt-2 px-4">
        <p className="text-xs" style={{ color: "#9D7A8A" }}>
          Pagamento seguro via Mercado Pago • Acesso imediato após confirmação
        </p>
      </div>
    </div>
  );
};

export default CursoAmorDeMae;

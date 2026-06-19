import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Star,
  Volume2,
  ShieldCheck,
  ChevronDown,
  Check,
  X,
  Package,
  Calculator,
  TrendingUp,
  Tag,
  Layers,
  Clock,
  Award,
  Infinity as InfinityIcon,
  GraduationCap,
  Smartphone,
  History,
  Gift,
} from "lucide-react";

const CTA_URL = "https://pay.kiwify.com.br/JTVdCzH";
const LOGO_URL = "https://i.ibb.co/HLpY6BcQ/Whats-App-Image-2026-06-12-at-17-30-00.jpg";
const MOCKUP_1 = "https://i.ibb.co/JwH7LGDh/Whats-App-Image-2026-06-12-at-18-01-22.jpg";
const MOCKUP_2 = "https://i.ibb.co/KHbPDqY/Whats-App-Image-2026-06-12-at-17-29-58.jpg";
const APP_HERO = "https://i.ibb.co/N4PdM3C/bb91f34f-f24e-4d25-adec-819068868cb7.png";
const YT_ID = "NDBbXTZNRzE";

// Brand tokens (scoped inline so we don't touch the dark global theme)
const C = {
  bg: "#FFFDFD",
  white: "#FFFFFF",
  rose: "#F4B7C8",
  roseAccent: "#E89CB4",
  roseCta: "#D97A9C",
  roseCtaDark: "#C46686",
  nude: "#F8F2EF",
  gray: "#6B7280",
  text: "#2E2E2E",
  textSoft: "#4B5563",
};

const CtaButton = ({
  children,
  className = "",
  size = "lg",
}: {
  children: React.ReactNode;
  className?: string;
  size?: "sm" | "lg";
}) => (
  <a
    href={CTA_URL}
    target="_blank"
    rel="noopener noreferrer"
    className={`inline-flex items-center justify-center gap-2 font-semibold rounded-full transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] ${
      size === "lg" ? "px-7 py-4 text-base md:text-lg" : "px-5 py-2.5 text-sm"
    } ${className}`}
    style={{
      background: `linear-gradient(135deg, ${C.roseCta} 0%, ${C.roseAccent} 100%)`,
      color: C.white,
      boxShadow: `0 12px 32px -10px ${C.roseCta}80, 0 4px 12px -4px ${C.roseCta}40`,
    }}
  >
    {children}
  </a>
);

const SectionTitle = ({
  eyebrow,
  title,
  subtitle,
  center = true,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  center?: boolean;
}) => (
  <div className={`max-w-3xl ${center ? "mx-auto text-center" : ""} mb-10 md:mb-14`}>
    {eyebrow && (
      <span
        className="inline-block text-xs font-semibold tracking-[0.18em] uppercase mb-3 px-3 py-1 rounded-full"
        style={{ background: C.nude, color: C.roseCta }}
      >
        {eyebrow}
      </span>
    )}
    <h2
      className="text-3xl md:text-5xl font-bold tracking-tight leading-[1.1]"
      style={{ color: C.text }}
    >
      {title}
    </h2>
    {subtitle && (
      <p
        className="mt-4 md:mt-5 text-base md:text-lg leading-relaxed"
        style={{ color: C.textSoft }}
      >
        {subtitle}
      </p>
    )}
  </div>
);

// ---- Sections ----

const TopNav = () => {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className="fixed top-0 inset-x-0 z-50 transition-all duration-300"
      style={{
        background: scrolled ? "rgba(255,253,253,0.85)" : "rgba(255,253,253,0.6)",
        backdropFilter: "saturate(180%) blur(18px)",
        WebkitBackdropFilter: "saturate(180%) blur(18px)",
        borderBottom: scrolled ? `1px solid ${C.nude}` : "1px solid transparent",
      }}
    >
      <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
        <a href="#top" className="flex items-center gap-2">
          <img
            src={LOGO_URL}
            alt="Próspera"
            className="h-9 w-9 rounded-xl object-cover"
            style={{ boxShadow: `0 4px 12px -4px ${C.roseCta}40` }}
          />
          <span
            className="font-bold tracking-tight text-lg hidden sm:block"
            style={{ color: C.text }}
          >
            Próspera
          </span>
        </a>
        <CtaButton size="sm">
          <Sparkles className="h-4 w-4" />
          Começar Agora
        </CtaButton>
      </div>
    </header>
  );
};

const Hero = () => (
  <section
    id="top"
    className="relative pt-28 pb-16 md:pt-36 md:pb-24 overflow-hidden"
    style={{
      background: `radial-gradient(1200px 600px at 50% -10%, ${C.rose}40, transparent 60%), ${C.bg}`,
    }}
  >
    <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full opacity-40 blur-3xl"
      style={{ background: C.rose }} />
    <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full opacity-30 blur-3xl"
      style={{ background: C.roseAccent }} />

    <div className="relative max-w-6xl mx-auto px-4 md:px-6">
      <div className="grid md:grid-cols-2 gap-10 md:gap-12 items-center">
        <div className="text-center md:text-left">
          <span
            className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase px-3 py-1.5 rounded-full mb-5"
            style={{ background: `${C.roseCta}15`, color: C.roseCtaDark }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Oferta de Lançamento
          </span>
          <h1
            className="text-[2rem] sm:text-4xl md:text-[3.25rem] font-bold leading-[1.05] tracking-tight"
            style={{ color: C.text }}
          >
            Você sabe quanto realmente{" "}
            <span style={{ color: C.roseCta }}>ganha</span> em cada venda?
          </h1>
          <p
            className="mt-5 text-base md:text-lg leading-relaxed max-w-xl mx-auto md:mx-0"
            style={{ color: C.textSoft }}
          >
            Descubra o lucro real dos seus produtos, organize seu ateliê e cobre com mais
            segurança usando a <strong style={{ color: C.text }}>Próspera</strong>.
          </p>

          <div className="mt-7 flex flex-col items-center md:items-start gap-3">
            <CtaButton>
              <Sparkles className="h-5 w-5" />
              Quero começar agora
            </CtaButton>
            <div
              className="inline-flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-full"
              style={{ background: C.nude, color: C.textSoft }}
            >
              <span>Acesse as aulas pela</span>
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/thumb/e/ed/Kiwify_logo_horizontal.svg/1280px-Kiwify_logo_horizontal.svg.png"
                alt="Kiwify"
                className="h-4 w-auto"
                loading="lazy"
              />
            </div>
            <div className="flex items-center gap-2 text-sm" style={{ color: C.gray }}>
              <div className="flex" style={{ color: "#F5B400" }}>
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <span>Mais confiança para gerir seu ateliê</span>
            </div>
          </div>
        </div>

        <div className="relative">
          <div
            className="absolute inset-0 -m-6 rounded-[2.5rem] blur-2xl opacity-60"
            style={{ background: `linear-gradient(135deg, ${C.rose}, ${C.roseAccent})` }}
          />
          <div
            className="relative rounded-[2rem] overflow-hidden p-3"
            style={{
              background: C.white,
              boxShadow: `0 30px 80px -20px ${C.roseCta}30, 0 10px 30px -10px ${C.roseCta}20`,
            }}
          >
            <img
              src={MOCKUP_1}
              alt="Aplicativo Próspera em ação"
              loading="eager"
              className="w-full h-auto rounded-[1.5rem]"
            />
          </div>
        </div>
      </div>
    </div>
  </section>
);

const VideoSection = () => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [muted, setMuted] = useState(true);

  const unmute = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({ event: "command", func: "unMute", args: [] }),
      "*"
    );
    win.postMessage(
      JSON.stringify({ event: "command", func: "setVolume", args: [100] }),
      "*"
    );
    setMuted(false);
  };

  return (
    <section className="py-16 md:py-24" style={{ background: C.bg }}>
      <div className="max-w-4xl mx-auto px-4 md:px-6">
        <SectionTitle
          eyebrow="Veja em ação"
          title={<>Conheça a <span style={{ color: C.roseCta }}>Próspera</span></>}
          subtitle="Em pouco mais de um minuto você entende como o software vai transformar a gestão do seu ateliê."
        />
        <div
          className="relative rounded-[2rem] overflow-hidden p-2 md:p-3"
          style={{
            background: C.white,
            boxShadow: `0 30px 80px -20px ${C.roseCta}25, 0 10px 30px -10px ${C.roseCta}15`,
          }}
        >
          <div className="relative aspect-video rounded-[1.5rem] overflow-hidden bg-black">
            <iframe
              ref={iframeRef}
              className="absolute inset-0 w-full h-full"
              src={`https://www.youtube.com/embed/${YT_ID}?autoplay=1&mute=1&controls=0&loop=1&playlist=${YT_ID}&modestbranding=1&rel=0&playsinline=1&enablejsapi=1`}
              title="Próspera - Apresentação"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
            {muted && (
              <button
                onClick={unmute}
                aria-label="Ativar som"
                className="absolute inset-0 flex items-center justify-center group cursor-pointer"
                style={{ background: "rgba(0,0,0,0.15)" }}
              >
                <span
                  className="flex items-center justify-center w-20 h-20 md:w-24 md:h-24 rounded-full transition-transform group-hover:scale-110"
                  style={{
                    background: "rgba(255,255,255,0.95)",
                    boxShadow: `0 20px 50px -10px ${C.roseCta}80`,
                  }}
                >
                  <Volume2 className="h-9 w-9 md:h-10 md:w-10" style={{ color: C.roseCta }} />
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

const IdentificationSection = () => {
  const items = [
    { icon: "💸", text: "Não sei quanto cobrar" },
    { icon: "📦", text: "Não controlo meus materiais" },
    { icon: "😰", text: "Tenho medo de passar orçamento" },
    { icon: "📉", text: "Trabalho muito e ganho pouco" },
    { icon: "🧮", text: "Faço tudo na calculadora" },
    { icon: "🤷", text: "Não sei meu lucro real" },
  ];
  return (
    <section className="py-16 md:py-24" style={{ background: C.nude }}>
      <div className="max-w-6xl mx-auto px-4 md:px-6">
        <SectionTitle
          eyebrow="Você se identifica?"
          title={
            <>
              Talvez o problema não seja falta de vendas.
              <br />
              <span style={{ color: C.roseCta }}>
                Talvez você só não saiba para onde seu dinheiro está indo.
              </span>
            </>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {items.map((it) => (
            <div
              key={it.text}
              className="flex items-center gap-4 p-5 md:p-6 rounded-2xl transition-all duration-300 hover:-translate-y-1"
              style={{
                background: C.white,
                boxShadow: `0 8px 24px -12px ${C.roseCta}25`,
                border: `1px solid ${C.nude}`,
              }}
            >
              <span className="text-3xl shrink-0">{it.icon}</span>
              <span className="font-medium text-base md:text-lg" style={{ color: C.text }}>
                {it.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const PainSection = () => (
  <section className="py-16 md:py-24" style={{ background: C.bg }}>
    <div className="max-w-3xl mx-auto px-4 md:px-6 text-center">
      <SectionTitle
        eyebrow="A verdade que ninguém te conta"
        title={
          <>
            Você sabe quanto realmente{" "}
            <span style={{ color: C.roseCta }}>sobra no seu bolso?</span>
          </>
        }
      />
      <div
        className="text-base md:text-lg leading-relaxed space-y-4"
        style={{ color: C.textSoft }}
      >
        <p>Você compra materiais.</p>
        <p>Você produz.</p>
        <p>Você vende.</p>
        <p>
          Mas no final do mês <strong style={{ color: C.text }}>não sabe exatamente quanto lucrou</strong>.
        </p>
        <p>
          A verdade é que muitas artesãs trabalham todos os dias sem saber se estão ganhando
          dinheiro ou apenas pagando contas.
        </p>
        <p
          className="text-lg md:text-xl font-semibold pt-4"
          style={{ color: C.text }}
        >
          A Próspera foi criada para acabar com essa dúvida.
        </p>
      </div>
    </div>
  </section>
);

const InvisibleLossSection = () => {
  const losses = [
    "Cobrar barato demais",
    "Aceitar encomendas sem lucro",
    "Comprar materiais sem controle",
    "Trabalhar muito e ganhar pouco",
    "Não conseguir crescer",
  ];
  return (
    <section className="py-16 md:py-24" style={{ background: C.nude }}>
      <div className="max-w-5xl mx-auto px-4 md:px-6">
        <SectionTitle
          eyebrow="Prejuízo invisível"
          title="O que está custando caro sem você perceber"
        />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {losses.map((l) => (
            <div
              key={l}
              className="flex items-center gap-3 p-5 rounded-2xl"
              style={{ background: C.white, border: `1px solid ${C.rose}40` }}
            >
              <span
                className="flex items-center justify-center w-9 h-9 rounded-full shrink-0"
                style={{ background: "#FEE2E2", color: "#DC2626" }}
              >
                <X className="h-5 w-5" strokeWidth={2.5} />
              </span>
              <span className="font-medium" style={{ color: C.text }}>{l}</span>
            </div>
          ))}
        </div>
        <p
          className="mt-10 text-center text-lg md:text-xl font-semibold max-w-2xl mx-auto"
          style={{ color: C.text }}
        >
          O prejuízo invisível do seu ateliê pode ser{" "}
          <span style={{ color: C.roseCta }}>muito maior</span> do que o valor da Próspera.
        </p>
      </div>
    </section>
  );
};

const KnowProsperaSection = () => {
  const features = [
    "Controle de estoque",
    "Precificação inteligente",
    "Valor da hora trabalhada",
    "Simulador de lucro",
    "Ranking de lucratividade",
    "Criação de kits e combos",
    "Calculadora de atacado",
    "Calculadora de promoções",
    "Histórico completo",
  ];
  return (
    <section
      className="py-20 md:py-28 relative overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${C.bg} 0%, ${C.nude} 100%)`,
      }}
    >
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full opacity-30 blur-3xl"
        style={{ background: C.rose }}
      />
      <div className="relative max-w-6xl mx-auto px-4 md:px-6">
        <SectionTitle
          eyebrow="Conheça a Próspera"
          title={
            <>
              A ferramenta que ajuda você a tomar decisões{" "}
              <span style={{ color: C.roseCta }}>com segurança</span>
            </>
          }
          subtitle="Criada especialmente para artesãs."
        />

        <div className="grid md:grid-cols-2 gap-10 md:gap-14 items-center">
          <div className="relative order-2 md:order-1">
            <div
              className="absolute inset-0 -m-8 rounded-[3rem] blur-3xl opacity-50"
              style={{ background: `linear-gradient(135deg, ${C.roseAccent}, ${C.rose})` }}
            />
            <div
              className="relative rounded-[2rem] overflow-hidden p-3"
              style={{
                background: C.white,
                boxShadow: `0 40px 100px -20px ${C.roseCta}35, 0 15px 40px -10px ${C.roseCta}20`,
              }}
            >
              <img
                src={APP_HERO}
                alt="Próspera funcionando no celular"
                loading="lazy"
                className="w-full h-auto rounded-[1.5rem]"
              />
            </div>
          </div>

          <ul className="order-1 md:order-2 space-y-3">
            {features.map((f) => (
              <li
                key={f}
                className="flex items-center gap-3 p-4 rounded-xl transition-all duration-300 hover:translate-x-1"
                style={{
                  background: C.white,
                  border: `1px solid ${C.nude}`,
                  boxShadow: `0 4px 12px -6px ${C.roseCta}20`,
                }}
              >
                <span
                  className="flex items-center justify-center w-8 h-8 rounded-full shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${C.roseCta}, ${C.roseAccent})`,
                    color: C.white,
                  }}
                >
                  <Check className="h-5 w-5" strokeWidth={3} />
                </span>
                <span className="font-medium text-base md:text-lg" style={{ color: C.text }}>
                  {f}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

const BeforeAfterSection = () => {
  const before = [
    "Não sei quanto cobrar",
    "Faço contas na calculadora",
    "Não sei meu lucro",
    "Não controlo meus materiais",
    "Tenho medo de passar orçamento",
  ];
  const after = [
    "Sei quanto cobrar",
    "Conheço meu lucro",
    "Organizo meu estoque",
    "Tenho mais confiança",
    "Tomo decisões com segurança",
  ];
  return (
    <section className="py-16 md:py-24" style={{ background: C.bg }}>
      <div className="max-w-6xl mx-auto px-4 md:px-6">
        <SectionTitle
          eyebrow="Sua transformação"
          title="Antes e depois da Próspera"
        />
        <div className="grid md:grid-cols-2 gap-5 md:gap-6">
          <div
            className="p-6 md:p-8 rounded-3xl"
            style={{ background: "#F9FAFB", border: `1px solid #E5E7EB` }}
          >
            <h3 className="text-lg font-bold mb-5 tracking-wide uppercase text-sm" style={{ color: C.gray }}>
              😟 Antes da Próspera
            </h3>
            <ul className="space-y-3">
              {before.map((b) => (
                <li key={b} className="flex items-center gap-3 text-base" style={{ color: C.textSoft }}>
                  <span className="text-xl">😟</span>{b}
                </li>
              ))}
            </ul>
          </div>
          <div
            className="p-6 md:p-8 rounded-3xl relative overflow-hidden"
            style={{
              background: `linear-gradient(135deg, ${C.white} 0%, ${C.nude} 100%)`,
              border: `1px solid ${C.rose}80`,
              boxShadow: `0 20px 50px -20px ${C.roseCta}40`,
            }}
          >
            <h3 className="text-lg font-bold mb-5 tracking-wide uppercase text-sm" style={{ color: C.roseCta }}>
              😊 Depois da Próspera
            </h3>
            <ul className="space-y-3">
              {after.map((a) => (
                <li key={a} className="flex items-center gap-3 text-base font-medium" style={{ color: C.text }}>
                  <span className="text-xl">😊</span>{a}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

const WhatYouGetSection = () => {
  const items = [
    { icon: Smartphone, title: "Aplicativo completo" },
    { icon: GraduationCap, title: "Treinamento" },
    { icon: Package, title: "Gestão de estoque" },
    { icon: Calculator, title: "Precificação inteligente" },
    { icon: TrendingUp, title: "Ranking de lucratividade" },
    { icon: Layers, title: "Simulador de lucro" },
    { icon: Tag, title: "Calculadora de atacado" },
    { icon: Gift, title: "Atualizações futuras" },
    { icon: InfinityIcon, title: "Acesso vitalício" },
  ];
  return (
    <section className="py-16 md:py-24" style={{ background: C.nude }}>
      <div className="max-w-6xl mx-auto px-4 md:px-6">
        <SectionTitle
          eyebrow="O que você recebe"
          title="Tudo o que está incluso"
        />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-5">
          {items.map((it) => (
            <div
              key={it.title}
              className="p-5 md:p-6 rounded-2xl flex flex-col items-start gap-3 transition-all duration-300 hover:-translate-y-1"
              style={{
                background: C.white,
                boxShadow: `0 8px 24px -12px ${C.roseCta}20`,
                border: `1px solid ${C.nude}`,
              }}
            >
              <span
                className="flex items-center justify-center w-11 h-11 rounded-xl"
                style={{
                  background: `linear-gradient(135deg, ${C.roseCta}15, ${C.roseAccent}25)`,
                  color: C.roseCta,
                }}
              >
                <it.icon className="h-5 w-5" />
              </span>
              <h3 className="font-semibold text-sm md:text-base leading-tight" style={{ color: C.text }}>
                {it.title}
              </h3>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const FaqItem = ({ q, a, index }: { q: string; a: string; index: number }) => {
  const [open, setOpen] = useState(false);
  const palettes = [
    { from: "#FCE4EC", to: "#F8BBD0", border: "#F48FB1", chevronBg: "#EC407A" },
    { from: "#FFD6E3", to: "#F4B7C8", border: "#E89CB4", chevronBg: "#D97A9C" },
    { from: "#FFE0EC", to: "#FFC1D9", border: "#FF8FB8", chevronBg: "#E91E63" },
    { from: "#FBDCE7", to: "#F5A8C2", border: "#E8739A", chevronBg: "#C2185B" },
  ];
  const p = palettes[index % palettes.length];
  return (
    <div
      className="rounded-2xl overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
      style={{
        background: `linear-gradient(135deg, ${p.from} 0%, ${p.to} 100%)`,
        border: `1.5px solid ${p.border}`,
        boxShadow: `0 8px 24px -10px ${p.chevronBg}40`,
      }}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-4 px-5 md:px-6 py-4 md:py-5 text-left"
      >
        <span className="font-semibold text-base md:text-lg" style={{ color: "#1F1235" }}>
          {q}
        </span>
        <span
          className="flex items-center justify-center w-9 h-9 rounded-full shrink-0 transition-transform"
          style={{
            background: p.chevronBg,
            color: "#FFFFFF",
            transform: open ? "rotate(180deg)" : "rotate(0)",
            boxShadow: `0 4px 12px -4px ${p.chevronBg}80`,
          }}
        >
          <ChevronDown className="h-5 w-5" strokeWidth={2.5} />
        </span>
      </button>
      <div
        className="grid transition-all duration-300 ease-out"
        style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <p
            className="px-5 md:px-6 pb-5 text-sm md:text-base leading-relaxed"
            style={{ color: "#3B2235" }}
          >
            {a}
          </p>
        </div>
      </div>
    </div>
  );
};


const FaqSection = () => {
  const faqs = [
    {
      q: "Já uso calculadora — preciso mesmo da Próspera?",
      a: "A calculadora só faz contas pontuais. A Próspera entende seu negócio: calcula a hora trabalhada, controla o estoque, simula lucro real, compara produtos e mostra exatamente quanto sobra no seu bolso. É a diferença entre dirigir no escuro e ter o painel completo do seu ateliê.",
    },
    {
      q: "Sou ruim com tecnologia. Vou conseguir usar?",
      a: "A Próspera foi desenhada para ser usada por qualquer artesã, mesmo quem nunca abriu um app de gestão. Você recebe um treinamento simples, em vídeo, passo a passo. Em poucos minutos já está cadastrando produtos e descobrindo seu lucro real.",
    },
    {
      q: "Vendo pouco. Vale a pena agora?",
      a: "Quem vende pouco é justamente quem mais perde por não saber precificar. Cobrar certo desde o início é o que vai te permitir crescer com lucro — e não apenas trabalhar mais e ganhar igual.",
    },
    {
      q: "Minha cidade não paga bem o artesanato.",
      a: "Esse é um dos maiores mitos. O que acontece, na maioria das vezes, é que o preço passado não tem base nenhuma — então sempre parece caro. Com a Próspera você apresenta um orçamento profissional, justificado e seguro. A percepção de valor muda completamente.",
    },
  ];
  return (
    <section className="py-16 md:py-24" style={{ background: C.bg }}>
      <div className="max-w-3xl mx-auto px-4 md:px-6">
        <SectionTitle
          eyebrow="Dúvidas frequentes"
          title="Tudo o que você precisa saber"
        />
        <div className="space-y-3">
          {faqs.map((f, i) => (
            <FaqItem key={f.q} q={f.q} a={f.a} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
};

const GuaranteeSection = () => (
  <section className="py-16 md:py-20" style={{ background: C.nude }}>
    <div className="max-w-3xl mx-auto px-4 md:px-6">
      <div
        className="p-8 md:p-12 rounded-3xl flex flex-col md:flex-row items-center gap-6 md:gap-8 text-center md:text-left"
        style={{
          background: C.white,
          boxShadow: `0 20px 60px -20px ${C.roseCta}30`,
          border: `1px solid ${C.rose}50`,
        }}
      >
        <span
          className="flex items-center justify-center w-20 h-20 md:w-24 md:h-24 rounded-2xl shrink-0"
          style={{
            background: `linear-gradient(135deg, ${C.roseCta}, ${C.roseAccent})`,
            color: C.white,
            boxShadow: `0 10px 30px -10px ${C.roseCta}80`,
          }}
        >
          <ShieldCheck className="h-10 w-10 md:h-12 md:w-12" />
        </span>
        <div>
          <h3 className="text-2xl md:text-3xl font-bold mb-2" style={{ color: C.text }}>
            Teste sem risco
          </h3>
          <p className="text-base md:text-lg" style={{ color: C.textSoft }}>
            Você terá <strong style={{ color: C.text }}>7 dias de garantia</strong> para conhecer
            a Próspera com tranquilidade. Se não for pra você, devolvemos cada centavo.
          </p>
        </div>
      </div>
    </div>
  </section>
);

const OfferSection = () => {
  const benefits = [
    "Aplicativo completo",
    "Todas as funções liberadas",
    "Treinamento completo",
    "Atualizações futuras",
    "Suporte",
  ];
  return (
    <section
      className="py-20 md:py-28 relative overflow-hidden"
      style={{
        background: `radial-gradient(800px 500px at 50% 50%, ${C.rose}50, transparent 70%), ${C.bg}`,
      }}
    >
      <div className="relative max-w-2xl mx-auto px-4 md:px-6">
        <div
          className="relative p-8 md:p-12 rounded-[2rem]"
          style={{
            background: C.white,
            boxShadow: `0 40px 120px -30px ${C.roseCta}50, 0 20px 60px -20px ${C.roseCta}30`,
            border: `1px solid ${C.rose}60`,
          }}
        >
          <div
            className="absolute inset-0 rounded-[2rem] pointer-events-none"
            style={{
              background: `linear-gradient(135deg, ${C.roseCta}05, transparent 50%)`,
            }}
          />
          <div className="relative text-center">
            <span
              className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase px-3 py-1.5 rounded-full mb-6"
              style={{ background: `${C.roseCta}15`, color: C.roseCtaDark }}
            >
              <Award className="h-3.5 w-3.5" />
              Oferta de lançamento
            </span>
            <h3
              className="text-xl md:text-2xl font-medium mb-2"
              style={{ color: C.textSoft }}
            >
              Comece hoje pagando apenas
            </h3>
            <div className="my-5">
              <span className="text-2xl align-top font-semibold" style={{ color: C.text }}>R$</span>
              <span
                className="text-6xl md:text-7xl font-bold tracking-tight mx-1"
                style={{
                  background: `linear-gradient(135deg, ${C.roseCta}, ${C.roseAccent})`,
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                49,90
              </span>
            </div>
            <div
              className="flex flex-wrap justify-center gap-2 text-xs font-medium mb-7"
              style={{ color: C.gray }}
            >
              <span className="px-3 py-1 rounded-full" style={{ background: C.nude }}>
                Pagamento único
              </span>
              <span className="px-3 py-1 rounded-full" style={{ background: C.nude }}>
                Sem mensalidade
              </span>
              <span className="px-3 py-1 rounded-full" style={{ background: C.nude }}>
                Acesso vitalício
              </span>
            </div>

            <ul className="space-y-2.5 text-left max-w-sm mx-auto mb-8">
              {benefits.map((b) => (
                <li key={b} className="flex items-center gap-3" style={{ color: C.text }}>
                  <span
                    className="flex items-center justify-center w-6 h-6 rounded-full shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${C.roseCta}, ${C.roseAccent})`,
                      color: C.white,
                    }}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                  <span className="font-medium">{b}</span>
                </li>
              ))}
            </ul>

            <CtaButton className="w-full">
              <Sparkles className="h-5 w-5" />
              Quero começar agora
            </CtaButton>
            <p className="mt-4 text-xs flex items-center justify-center gap-1.5" style={{ color: C.gray }}>
              <ShieldCheck className="h-3.5 w-3.5" /> Pagamento seguro · 7 dias de garantia
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

const FinalCta = () => (
  <section
    className="py-20 md:py-28 relative overflow-hidden"
    style={{
      background: `linear-gradient(135deg, ${C.roseCta} 0%, ${C.roseAccent} 50%, ${C.rose} 100%)`,
    }}
  >
    <div className="absolute inset-0 opacity-30"
      style={{ background: `radial-gradient(600px 400px at 30% 20%, ${C.white}60, transparent), radial-gradient(500px 400px at 80% 80%, ${C.white}40, transparent)` }} />
    <div className="relative max-w-3xl mx-auto px-4 md:px-6 text-center">
      <h2
        className="text-3xl md:text-5xl font-bold tracking-tight leading-[1.1] mb-6"
        style={{ color: C.white }}
      >
        Seu ateliê merece dar lucro
      </h2>
      <div
        className="space-y-3 text-base md:text-lg mb-9 max-w-xl mx-auto"
        style={{ color: "#FFFFFFE6" }}
      >
        <p>Pare de adivinhar preços.</p>
        <p>Pare de vender sem saber quanto ganhou.</p>
        <p>Tenha segurança para cobrar. Organize seu ateliê.</p>
        <p>Descubra o lucro real dos seus produtos.</p>
        <p className="font-semibold" style={{ color: C.white }}>
          Transforme seu ateliê em um negócio mais lucrativo e próspero.
        </p>
      </div>
      <a
        href={CTA_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 font-semibold rounded-full px-8 py-4 text-base md:text-lg transition-all duration-300 hover:scale-[1.03] active:scale-[0.98]"
        style={{
          background: C.white,
          color: C.roseCta,
          boxShadow: "0 20px 50px -10px rgba(0,0,0,0.25)",
        }}
      >
        <Sparkles className="h-5 w-5" />
        Quero começar com a Próspera
      </a>
    </div>
  </section>
);

const Footer = () => (
  <footer className="py-10 md:py-12" style={{ background: C.text, color: "#D1D5DB" }}>
    <div className="max-w-6xl mx-auto px-4 md:px-6 flex flex-col md:flex-row gap-6 items-center justify-between text-center md:text-left">
      <div className="flex items-center gap-3">
        <img src={LOGO_URL} alt="Próspera" className="h-10 w-10 rounded-xl object-cover" />
        <div>
          <p className="font-bold text-base" style={{ color: C.white }}>Próspera</p>
          <p className="text-xs">Gestão Inteligente para Artesãs</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm justify-center">
        <a href="#" className="hover:underline">Política de Privacidade</a>
        <a href="#" className="hover:underline">Termos de Uso</a>
      </div>
      <p className="text-xs opacity-70">© {new Date().getFullYear()} Próspera</p>
    </div>
  </footer>
);

const ProsperaArtesa = () => {
  useEffect(() => {
    document.title = "Próspera — Gestão Inteligente para Artesãs";
    const prev = document.body.style.background;
    document.body.style.background = C.bg;

    // SEO meta
    const setMeta = (name: string, content: string, attr: "name" | "property" = "name") => {
      let el = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
      return el;
    };
    const desc = setMeta(
      "description",
      "Próspera — software de gestão para artesãs. Descubra o lucro real dos seus produtos, organize seu ateliê e cobre com segurança."
    );
    // Hide from search engines per request
    const robots = setMeta("robots", "noindex, nofollow");
    const ogT = setMeta("og:title", "Próspera — Gestão Inteligente para Artesãs", "property");
    const ogD = setMeta(
      "og:description",
      "Descubra o lucro real dos seus produtos, organize seu ateliê e cobre com segurança.",
      "property"
    );

    // Meta Pixel
    const PIXEL_ID = "2616100128572053";
    const pixelScript = document.createElement("script");
    pixelScript.id = "meta-pixel-prospera";
    pixelScript.innerHTML = `
      !function(f,b,e,v,n,t,s)
      {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
      n.callMethod.apply(n,arguments):n.queue.push(arguments)};
      if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
      n.queue=[];t=b.createElement(e);t.async=!0;
      t.src=v;s=b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t,s)}(window, document,'script',
      'https://connect.facebook.net/en_US/fbevents.js');
      fbq('init', '${PIXEL_ID}');
      fbq('track', 'PageView');
    `;
    document.head.appendChild(pixelScript);
    const pixelNoscript = document.createElement("noscript");
    pixelNoscript.id = "meta-pixel-prospera-ns";
    pixelNoscript.innerHTML = `<img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1" />`;
    document.body.appendChild(pixelNoscript);

    return () => {
      document.body.style.background = prev;
      document.title = "Criarte com Propósito - Área de Membros";
      robots.remove();
      desc.remove();
      ogT.remove();
      ogD.remove();
      pixelScript.remove();
      pixelNoscript.remove();
    };
  }, []);

  return (
    <div
      className="min-h-screen scroll-smooth"
      style={{ background: C.bg, color: C.text, fontFamily: "'Poppins', sans-serif" }}
    >
      <TopNav />
      <main>
        <Hero />
        <VideoSection />
        <IdentificationSection />
        <PainSection />
        <InvisibleLossSection />
        <KnowProsperaSection />
        <BeforeAfterSection />
        <WhatYouGetSection />
        <FaqSection />
        <GuaranteeSection />
        <OfferSection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
};

export default ProsperaArtesa;

import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Sparkles, Heart, Check, Gift } from "lucide-react";

type FormData = {
  name: string;
  email: string;
  whatsapp: string;
  ja_comprou: string;
  fase_atual: string;
  motivo_nao_comprou: string;
  maior_trava: string;
  interesse_mes: string;
  com_passo_a_passo_comecaria: string;
  gostaria_aprender: string;
  equipamentos: string;
  conteudo_ajudaria: string;
  quer_mimo_whatsapp: string;
};

type StepType = "intro" | "input" | "single" | "textarea" | "final";

interface Step {
  type: StepType;
  field?: keyof FormData;
  emoji?: string;
  question?: string;
  subtitle?: string;
  placeholder?: string;
  inputType?: string;
  options?: { value: string; label: string; emoji?: string }[];
  required?: boolean;
}

const steps: Step[] = [
  { type: "intro" },
  {
    type: "input",
    field: "name",
    emoji: "💖",
    question: "Qual é o seu nome?",
    subtitle: "Adoraria te chamar pelo nome ✨",
    placeholder: "Digite seu nome",
    required: true,
  },
  {
    type: "input",
    field: "email",
    emoji: "💌",
    question: "Qual seu melhor e-mail?",
    subtitle: "Prometo não te encher de e-mails",
    placeholder: "seu@email.com",
    inputType: "email",
    required: true,
  },
  {
    type: "input",
    field: "whatsapp",
    emoji: "📱",
    question: "E seu WhatsApp?",
    subtitle: "É por aqui que vou te enviar o mimo 😉",
    placeholder: "(00) 00000-0000",
    inputType: "tel",
    required: true,
  },
  {
    type: "single",
    field: "ja_comprou",
    emoji: "🛍️",
    question: "Você já comprou algum arquivo meu?",
    options: [
      { value: "sim", label: "Sim, já comprei", emoji: "💕" },
      { value: "nao", label: "Ainda não comprei", emoji: "🌸" },
    ],
    required: true,
  },
  {
    type: "single",
    field: "fase_atual",
    emoji: "🌱",
    question: "Hoje, qual dessas opções mais se encaixa com você?",
    options: [
      { value: "vendo", label: "Já trabalho com papelaria e vendo", emoji: "💼" },
      { value: "comecando", label: "Estou começando agora", emoji: "🌱" },
      { value: "quero-comecar", label: "Quero começar, mas ainda não comecei", emoji: "💭" },
      { value: "sem-interesse", label: "Não tenho interesse em trabalhar com isso", emoji: "🙈" },
    ],
    required: true,
  },
  {
    type: "single",
    field: "motivo_nao_comprou",
    emoji: "🤔",
    question: "Se você ainda não comprou, qual o principal motivo?",
    options: [
      { value: "dinheiro", label: "Falta de dinheiro no momento", emoji: "💸" },
      { value: "medo", label: "Tenho medo de não conseguir fazer/vender", emoji: "😰" },
      { value: "observando", label: "Ainda estou só observando", emoji: "👀" },
      { value: "nao-entendi", label: "Não entendi direito como funciona", emoji: "🤷‍♀️" },
      { value: "outro", label: "Outro motivo", emoji: "💬" },
    ],
  },
  {
    type: "single",
    field: "maior_trava",
    emoji: "🔓",
    question: "O que mais te trava hoje na papelaria?",
    options: [
      { value: "corte", label: "Corte e montagem", emoji: "✂️" },
      { value: "vendas", label: "Falta de vendas", emoji: "📉" },
      { value: "tempo", label: "Falta de tempo", emoji: "⏰" },
      { value: "inseguranca", label: "Insegurança", emoji: "😟" },
      { value: "comecar", label: "Não sei por onde começar", emoji: "🤯" },
    ],
    required: true,
  },
  {
    type: "single",
    field: "interesse_mes",
    emoji: "🚀",
    question: "Tem interesse real em começar ou crescer ainda esse mês?",
    options: [
      { value: "sim", label: "Sim, quero começar agora", emoji: "🔥" },
      { value: "organizando", label: "Sim, mas ainda me organizando", emoji: "📋" },
      { value: "nao", label: "Não é prioridade no momento", emoji: "🌙" },
    ],
    required: true,
  },
  {
    type: "single",
    field: "com_passo_a_passo_comecaria",
    emoji: "🗺️",
    question: "Se eu te ajudasse com um passo a passo simples, você começaria?",
    options: [
      { value: "sim", label: "Sim, com certeza!", emoji: "🙌" },
      { value: "talvez", label: "Talvez", emoji: "🤔" },
      { value: "nao", label: "Não", emoji: "🙅‍♀️" },
    ],
    required: true,
  },
  {
    type: "textarea",
    field: "gostaria_aprender",
    emoji: "✨",
    question: "O que você mais gostaria de aprender agora?",
    subtitle: "Pode escrever do seu jeito 💕",
    placeholder: "Ex: aprender a vender no Instagram, fazer caixinhas...",
  },
  {
    type: "single",
    field: "equipamentos",
    emoji: "🖨️",
    question: "Você já tem equipamentos para trabalhar com papelaria?",
    options: [
      { value: "tudo", label: "Sim, impressora e máquina de corte", emoji: "🎯" },
      { value: "impressora", label: "Tenho só impressora", emoji: "🖨️" },
      { value: "nada", label: "Ainda não tenho equipamentos", emoji: "📦" },
      { value: "nao-sei", label: "Não sei exatamente o que preciso", emoji: "❓" },
    ],
    required: true,
  },
  {
    type: "single",
    field: "conteudo_ajudaria",
    emoji: "📚",
    question: "Qual tipo de conteúdo mais te ajudaria agora?",
    options: [
      { value: "passo-a-passo", label: "Passo a passo para começar", emoji: "👣" },
      { value: "arquivos", label: "Arquivos prontos para vender", emoji: "📁" },
      { value: "vendas", label: "Dicas de vendas", emoji: "💰" },
      { value: "montagem", label: "Aulas de montagem", emoji: "🎨" },
      { value: "produtos", label: "Ideias de produtos lucrativos", emoji: "💡" },
    ],
    required: true,
  },
  {
    type: "single",
    field: "quer_mimo_whatsapp",
    emoji: "🎁",
    question: "Quer receber um mimo especial no WhatsApp?",
    subtitle: "Tenho um presentinho preparado pra você 💝",
    options: [
      { value: "sim", label: "Sim, quero receber!", emoji: "🥰" },
      { value: "talvez", label: "Talvez", emoji: "😊" },
      { value: "nao", label: "Não, obrigada", emoji: "🙏" },
    ],
    required: true,
  },
  { type: "final" },
];

const Pesquisa = () => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [animKey, setAnimKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    whatsapp: "",
    ja_comprou: "",
    fase_atual: "",
    motivo_nao_comprou: "",
    maior_trava: "",
    interesse_mes: "",
    com_passo_a_passo_comecaria: "",
    gostaria_aprender: "",
    equipamentos: "",
    conteudo_ajudaria: "",
    quer_mimo_whatsapp: "",
  });

  const step = steps[currentStep];
  const totalQuestions = steps.filter((s) => s.type !== "intro" && s.type !== "final").length;
  const currentQuestionIndex = steps.slice(0, currentStep + 1).filter((s) => s.type !== "intro" && s.type !== "final").length;
  const progress = step.type === "intro" ? 0 : step.type === "final" ? 100 : (currentQuestionIndex / totalQuestions) * 100;

  const goNext = () => {
    setDirection("next");
    setAnimKey((k) => k + 1);
    setCurrentStep((s) => Math.min(s + 1, steps.length - 1));
  };

  const goPrev = () => {
    setDirection("prev");
    setAnimKey((k) => k + 1);
    setCurrentStep((s) => Math.max(s - 1, 0));
  };

  const updateField = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSelect = (field: keyof FormData, value: string) => {
    const newData = { ...formData, [field]: value };
    setFormData(newData);
    setTimeout(() => {
      if (currentStep === steps.length - 2) {
        submit(newData);
      } else {
        goNext();
      }
    }, 350);
  };

  const submit = async (dataToSubmit?: FormData) => {
    const payload = dataToSubmit || formData;
    setLoading(true);
    try {
      const { error } = await supabase.from("lead_form_responses").insert([payload]);
      if (error) {
        console.error("Supabase insert error:", error);
        throw error;
      }
      goNext();
    } catch (e: any) {
      toast.error("Erro ao enviar: " + (e?.message || "Tente novamente."));
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const canProceedInput = () => {
    if (!step.field) return true;
    const val = formData[step.field];
    if (!step.required) return true;
    if (step.field === "email") return /\S+@\S+\.\S+/.test(val);
    return val.trim().length > 0;
  };

  // Auto-submit on last question answered before final
  useEffect(() => {
    if (step.type === "final" && currentStep === steps.length - 1) {
      // already on final - data was submitted
    }
  }, [currentStep, step.type]);

  // Handle Enter key for input/textarea steps
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (step.type === "input" || step.type === "textarea")) {
        if (step.type === "textarea" && !e.shiftKey) {
          e.preventDefault();
          if (canProceedInput()) handleAdvance();
        } else if (step.type === "input") {
          e.preventDefault();
          if (canProceedInput()) handleAdvance();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, formData]);

  useEffect(() => {
    if (step.type !== "input" && step.type !== "textarea") return;

    const isSmallTouchDevice = window.innerWidth <= 768 && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
    if (isSmallTouchDevice) return;

    const targetRef = step.type === "input" ? inputRef : textareaRef;
    const focusDelay = 120;

    const timeout = window.setTimeout(() => {
      targetRef.current?.focus({ preventScroll: true });
    }, focusDelay);

    return () => window.clearTimeout(timeout);
  }, [animKey, step.type]);

  const isLastQuestion = currentStep === steps.length - 2;
  const usesTextField = step.type === "input" || step.type === "textarea";
  const handleAdvance = () => {
    if (isLastQuestion) {
      submit();
    } else {
      goNext();
    }
  };

  const animClass = direction === "next" ? "animate-slide-in-right-fade" : "animate-slide-in-left-fade";

  return (
    <div
      className="w-full flex flex-col relative overflow-x-hidden"
      style={{
        background: "linear-gradient(135deg, #FFE4EC 0%, #FFD6E8 25%, #F4D4F0 60%, #E8D5F2 100%)",
        minHeight: "100svh",
      }}
    >
      {/* Decorative blobs */}
      <div className="pointer-events-none absolute top-0 -left-20 w-72 h-72 rounded-full opacity-40 blur-3xl" style={{ background: "#FFB6CE" }} />
      <div className="pointer-events-none absolute bottom-0 -right-20 w-96 h-96 rounded-full opacity-30 blur-3xl" style={{ background: "#D8B4F8" }} />
      <div className="pointer-events-none absolute top-1/3 right-10 w-40 h-40 rounded-full opacity-20 blur-2xl" style={{ background: "#FFCBA4" }} />

      {/* Progress bar */}
      {step.type !== "intro" && step.type !== "final" && (
        <div
          className="relative z-20 px-4 pb-2 max-w-2xl mx-auto w-full"
          style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 1rem)" }}
        >
          <div className="flex items-center justify-between mb-2">
            <button
              onClick={goPrev}
              className="flex items-center gap-1 text-[#831843] text-sm font-medium hover:text-[#BE185D] transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
            <span className="text-xs font-bold text-[#831843] bg-white/60 backdrop-blur-sm px-3 py-1 rounded-full">
              {currentQuestionIndex} de {totalQuestions}
            </span>
          </div>
          <div className="h-2 w-full bg-white/40 rounded-full overflow-hidden backdrop-blur-sm">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${progress}%`,
                background: "linear-gradient(90deg, #EC4899, #A855F7)",
              }}
            />
          </div>
        </div>
      )}

      {/* Step content */}
      <div
        className={`flex-1 flex justify-center px-4 py-6 relative z-10 overflow-y-auto ${usesTextField ? "items-start pt-10 md:items-center md:pt-6" : "items-center"}`}
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)" }}
      >
        <div key={animKey} className={`w-full max-w-xl mx-auto ${animClass}`}>
          {step.type === "intro" && (
            <div className="text-center space-y-8 px-2">
              <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-white/60 backdrop-blur-sm shadow-xl mb-2 animate-bounce-soft">
                <Sparkles className="h-12 w-12 text-[#EC4899]" />
              </div>
              <div className="space-y-4">
                <h1 className="text-4xl md:text-5xl font-bold text-[#581C3F] leading-tight">
                  Quero te conhecer melhor <span className="inline-block animate-wiggle">💖</span>
                </h1>
                <p className="text-lg text-[#7C2D5A] max-w-md mx-auto leading-relaxed">
                  Leva menos de 2 minutinhos e vai me ajudar MUITO a te ajudar melhor.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3 text-2xl pt-2">
                <span className="animate-float-1">🌸</span>
                <span className="animate-float-2">✨</span>
                <span className="animate-float-3">💕</span>
                <span className="animate-float-1">📦</span>
                <span className="animate-float-2">✂️</span>
              </div>
              <Button
                onClick={goNext}
                size="lg"
                className="h-16 px-12 text-lg font-bold rounded-full shadow-xl shadow-pink-300/50 hover:shadow-2xl hover:shadow-pink-400/60 hover:scale-105 active:scale-95 transition-all duration-300 border-0"
                style={{ background: "linear-gradient(135deg, #EC4899, #A855F7)" }}
              >
                Começar agora
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <p className="text-xs text-[#831843]/70">⏱️ Menos de 2 minutos · 🔒 Seus dados protegidos</p>
            </div>
          )}

          {step.type === "input" && step.field && (
            <div className="space-y-8">
              <div className="text-center space-y-3">
                <div className="text-5xl mb-2 animate-bounce-soft inline-block">{step.emoji}</div>
                <h2 className="text-3xl md:text-4xl font-bold text-[#581C3F] leading-tight">{step.question}</h2>
                {step.subtitle && <p className="text-base text-[#7C2D5A]">{step.subtitle}</p>}
              </div>
              <div className="space-y-4 animate-stagger-1">
                <Input
                  ref={inputRef}
                  type={step.inputType || "text"}
                  value={formData[step.field]}
                  onChange={(e) => updateField(step.field!, e.target.value)}
                  placeholder={step.placeholder}
                  autoComplete={step.field === "email" ? "email" : step.field === "name" ? "name" : step.field === "whatsapp" ? "tel" : "off"}
                  autoCapitalize={step.field === "email" ? "none" : "sentences"}
                  autoCorrect="off"
                  spellCheck={false}
                  className="h-16 w-full max-w-full text-lg text-center bg-white/80 backdrop-blur-sm border-2 border-white/80 rounded-2xl shadow-lg focus-visible:ring-4 focus-visible:ring-pink-300/50 focus-visible:border-pink-400 placeholder:text-[#831843]/40 text-[#581C3F] font-medium"
                />
                <Button
                  onClick={handleAdvance}
                  disabled={!canProceedInput() || loading}
                  className="w-full h-14 text-base font-bold rounded-2xl shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all border-0 disabled:opacity-50 disabled:hover:scale-100"
                  style={{ background: "linear-gradient(135deg, #EC4899, #A855F7)" }}
                >
                  {isLastQuestion ? (loading ? "Enviando..." : "Finalizar") : "OK"}
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
                <p className="text-center text-xs text-[#831843]/60">
                  Pressione <kbd className="px-2 py-0.5 bg-white/60 rounded text-[#831843] font-bold">Enter</kbd> para continuar
                </p>
              </div>
            </div>
          )}

          {step.type === "single" && step.field && step.options && (
            <div className="space-y-7">
              <div className="text-center space-y-3">
                <div className="text-5xl mb-2 animate-bounce-soft inline-block">{step.emoji}</div>
                <h2 className="text-2xl md:text-3xl font-bold text-[#581C3F] leading-tight px-2">{step.question}</h2>
                {step.subtitle && <p className="text-base text-[#7C2D5A]">{step.subtitle}</p>}
              </div>
              <div className="space-y-3">
                {step.options.map((opt, i) => {
                  const selected = formData[step.field!] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => handleSelect(step.field!, opt.value)}
                      className={`w-full text-left p-5 rounded-2xl backdrop-blur-sm border-2 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] flex items-center gap-4 group animate-stagger-${Math.min(i + 1, 5)} ${
                        selected
                          ? "bg-gradient-to-r from-pink-500 to-purple-500 border-transparent text-white shadow-xl"
                          : "bg-white/70 border-white/80 text-[#581C3F] hover:bg-white/90 hover:border-pink-300 shadow-md hover:shadow-lg"
                      }`}
                    >
                      {opt.emoji && <span className="text-2xl">{opt.emoji}</span>}
                      <span className="flex-1 font-semibold text-base md:text-lg">{opt.label}</span>
                      {selected ? (
                        <Check className="h-5 w-5 shrink-0" />
                      ) : (
                        <ArrowRight className="h-5 w-5 shrink-0 opacity-0 group-hover:opacity-60 transition-opacity" />
                      )}
                    </button>
                  );
                })}
              </div>
              {!step.required && (
                <button
                  onClick={goNext}
                  className="w-full text-center text-sm text-[#831843]/70 font-medium hover:text-[#BE185D] transition-colors py-2"
                >
                  Pular essa pergunta →
                </button>
              )}
            </div>
          )}

          {step.type === "textarea" && step.field && (
            <div className="space-y-7">
              <div className="text-center space-y-3">
                <div className="text-5xl mb-2 animate-bounce-soft inline-block">{step.emoji}</div>
                <h2 className="text-3xl md:text-4xl font-bold text-[#581C3F] leading-tight">{step.question}</h2>
                {step.subtitle && <p className="text-base text-[#7C2D5A]">{step.subtitle}</p>}
              </div>
              <div className="space-y-4">
                <Textarea
                  ref={textareaRef}
                  value={formData[step.field]}
                  onChange={(e) => updateField(step.field!, e.target.value)}
                  placeholder={step.placeholder}
                  rows={5}
                  className="text-base bg-white/80 backdrop-blur-sm border-2 border-white/80 rounded-2xl shadow-lg focus-visible:ring-4 focus-visible:ring-pink-300/50 focus-visible:border-pink-400 placeholder:text-[#831843]/40 text-[#581C3F] resize-none p-5"
                />
                <Button
                  onClick={handleAdvance}
                  disabled={loading}
                  className="w-full h-14 text-base font-bold rounded-2xl shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all border-0"
                  style={{ background: "linear-gradient(135deg, #EC4899, #A855F7)" }}
                >
                  {isLastQuestion ? (loading ? "Enviando..." : "Finalizar") : "Continuar"}
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
                {!step.required && (
                  <button
                    onClick={goNext}
                    className="w-full text-center text-sm text-[#831843]/70 font-medium hover:text-[#BE185D] transition-colors py-1"
                  >
                    Pular essa pergunta →
                  </button>
                )}
              </div>
            </div>
          )}

          {step.type === "final" && (
            <div className="text-center space-y-6 px-2 max-w-lg mx-auto">
              <div className="space-y-3">
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full shadow-2xl animate-bounce-soft" style={{ background: "linear-gradient(135deg, #EC4899, #A855F7)" }}>
                  <Gift className="h-10 w-10 text-white" />
                </div>
                <h1 className="text-3xl md:text-4xl font-bold text-[#581C3F] leading-tight">
                  Seu presente por ter chegado até aqui 🎁
                </h1>
              </div>

              {/* Vídeo embed */}
              <div className="relative w-full overflow-hidden rounded-2xl shadow-2xl bg-black" style={{ aspectRatio: "9 / 16", maxHeight: "60vh", margin: "0 auto" }}>
                <iframe
                  src="https://www.youtube.com/embed/RdrIDnwO5Es?modestbranding=1&rel=0&showinfo=0&controls=1&playsinline=1&iv_load_policy=3&fs=0&disablekb=1"
                  title="Mensagem especial"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 w-full h-full border-0"
                />
              </div>

              {/* Texto recompensa */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl p-6 text-left space-y-4 border-2 border-white/80">
                <p className="text-base text-[#581C3F] leading-relaxed">
                  Obrigada por responder 💖<br />
                  Suas respostas são muito importantes pra mim.
                </p>
                <p className="text-base text-[#581C3F] leading-relaxed">
                  Como forma de gratidão, preparei um presente:
                </p>

                <div className="rounded-xl p-4 text-center shadow-lg" style={{ background: "linear-gradient(135deg, #EC4899, #A855F7)" }}>
                  <p className="text-white text-sm font-medium mb-1">💰 Cupom de R$10,00</p>
                  <p className="text-white text-2xl font-bold tracking-wider">PRESENTE10</p>
                </div>

                <div className="text-[#581C3F] text-base leading-relaxed space-y-1">
                  <p className="font-semibold">Você pode:</p>
                  <p>✨ Escolher um arquivo gratuito</p>
                  <p className="text-center text-[#7C2D5A] text-sm">ou</p>
                  <p>✨ Usar como desconto em qualquer outro da loja</p>
                </div>

                <div className="bg-pink-100/70 border-l-4 border-pink-500 rounded-lg p-3">
                  <p className="text-[#581C3F] text-sm font-bold">
                    ⏳ ESSE CUPOM É VÁLIDO POR 24 HORAS
                  </p>
                  <p className="text-[#7C2D5A] text-sm mt-1">
                    Já entra e escolhe algo que faça sentido pra você agora.
                  </p>
                </div>

                <p className="text-sm text-[#7C2D5A] leading-relaxed">
                  💡 Lá dentro você vai encontrar arquivos prontos, fáceis de produzir e que já ajudam muitas artesãs a vender todos os dias.
                </p>
              </div>

              <p className="text-base font-semibold text-[#581C3F]">👇 Escolha seu presente:</p>

              <a
                href="https://criartecomproposito.lpqv.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full"
              >
                <Button
                  size="lg"
                  className="w-full h-16 text-lg font-bold rounded-full shadow-xl shadow-pink-300/50 hover:shadow-2xl hover:scale-[1.02] active:scale-95 transition-all duration-300 border-0"
                  style={{ background: "linear-gradient(135deg, #EC4899, #A855F7)" }}
                >
                  Quero meu presente 🎁
                </Button>
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Footer brand */}
      {step.type !== "intro" && (
        <div className="relative z-10 text-center pb-4 text-xs text-[#831843]/60 font-medium">
          Feito com 💕 por Criarte com Propósito
        </div>
      )}
    </div>
  );
};

export default Pesquisa;

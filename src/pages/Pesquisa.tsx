import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Heart, Send, CheckCircle2 } from "lucide-react";

const Pesquisa = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase
        .from("lead_form_responses")
        .insert([formData]);

      if (error) throw error;

      setSubmitted(true);
      toast.success("Pesquisa enviada com sucesso! ❤️");
    } catch (error: any) {
      console.error("Error submitting form:", error);
      toast.error("Erro ao enviar pesquisa. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-[#FDF2F8] to-[#FCE7F3]">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-xl text-center border-2 border-[#FBCFE8]">
          <div className="w-20 h-20 bg-[#FDF2F8] rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-[#EC4899]" />
          </div>
          <h2 className="text-2xl font-bold text-[#831843] mb-4">Obrigada por responder!</h2>
          <p className="text-[#6B2149] mb-8">
            Suas respostas são muito importantes para que eu possa criar conteúdos ainda melhores para você.
          </p>
          <Button 
            onClick={() => navigate("/")}
            className="w-full bg-[#EC4899] hover:bg-[#DB2777] text-white rounded-xl py-6 text-lg font-semibold"
          >
            Voltar para o início
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FDF2F8] to-[#FCE7F3] pb-20">
      <div className="max-w-2xl mx-auto px-4 pt-10">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold mb-4 bg-[#FCE7F3] text-[#BE185D]">
            <Heart className="h-4 w-4 fill-current" />
            SUA OPINIÃO IMPORTA
          </div>
          <h1 className="text-3xl font-bold text-[#831843] mb-2 font-serif">
            Queremos te conhecer melhor
          </h1>
          <p className="text-[#9D174D]">
            Responda rapidinho e ajude a gente a criar materiais incríveis para você!
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8 bg-white p-6 md:p-8 rounded-3xl shadow-lg border border-[#FBCFE8]">
          <div className="space-y-6">
            <h3 className="text-xl font-bold text-[#831843] border-b pb-2 border-[#FCE7F3]">Dados Pessoais</h3>
            
            <div className="space-y-2">
              <Label htmlFor="name">Seu Nome</Label>
              <Input 
                id="name" 
                required 
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="Como você gostaria de ser chamada?"
                className="rounded-xl border-[#FBCFE8] focus:ring-[#EC4899]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input 
                  id="email" 
                  type="email" 
                  required 
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  placeholder="Seu melhor e-mail"
                  className="rounded-xl border-[#FBCFE8]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="whatsapp">WhatsApp</Label>
                <Input 
                  id="whatsapp" 
                  required 
                  value={formData.whatsapp}
                  onChange={(e) => setFormData({...formData, whatsapp: e.target.value})}
                  placeholder="(00) 00000-0000"
                  className="rounded-xl border-[#FBCFE8]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-6 pt-4">
            <h3 className="text-xl font-bold text-[#831843] border-b pb-2 border-[#FCE7F3]">Sobre Você</h3>
            
            <div className="space-y-3">
              <Label>Já comprou algum kit ou curso meu?</Label>
              <RadioGroup 
                onValueChange={(v) => setFormData({...formData, ja_comprou: v})}
                className="flex flex-col space-y-2"
                required
              >
                <div className="flex items-center space-x-2 bg-[#FDF2F8] p-3 rounded-xl border border-[#FBCFE8]">
                  <RadioGroupItem value="sim" id="ja-sim" />
                  <Label htmlFor="ja-sim" className="flex-1 cursor-pointer">Sim</Label>
                </div>
                <div className="flex items-center space-x-2 bg-[#FDF2F8] p-3 rounded-xl border border-[#FBCFE8]">
                  <RadioGroupItem value="nao" id="ja-nao" />
                  <Label htmlFor="ja-nao" className="flex-1 cursor-pointer">Não</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-3">
              <Label>Qual fase você está hoje?</Label>
              <RadioGroup 
                onValueChange={(v) => setFormData({...formData, fase_atual: v})}
                className="flex flex-col space-y-2"
                required
              >
                {[
                  { id: "f-1", v: "começando", l: "Estou começando agora (zero)" },
                  { id: "f-2", v: "ja-vendo", l: "Já estou vendo/fazendo algumas coisas" },
                  { id: "f-3", v: "profissional", l: "Já sou profissional e quero me aperfeiçoar" }
                ].map((item) => (
                  <div key={item.id} className="flex items-center space-x-2 bg-[#FDF2F8] p-3 rounded-xl border border-[#FBCFE8]">
                    <RadioGroupItem value={item.v} id={item.id} />
                    <Label htmlFor={item.id} className="flex-1 cursor-pointer">{item.l}</Label>
                  </div>
                ))}
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="motivo">Se ainda não comprou, por que não?</Label>
              <Textarea 
                id="motivo"
                value={formData.motivo_nao_comprou}
                onChange={(e) => setFormData({...formData, motivo_nao_comprou: e.target.value})}
                placeholder="Ex: Falta de tempo, preço, dúvida no conteúdo..."
                className="rounded-xl border-[#FBCFE8] min-h-[100px]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="trava">Qual sua maior trava hoje?</Label>
              <Textarea 
                id="trava"
                required
                value={formData.maior_trava}
                onChange={(e) => setFormData({...formData, maior_trava: e.target.value})}
                placeholder="O que te impede de começar ou crescer?"
                className="rounded-xl border-[#FBCFE8] min-h-[100px]"
              />
            </div>
          </div>

          <div className="space-y-6 pt-4">
            <h3 className="text-xl font-bold text-[#831843] border-b pb-2 border-[#FCE7F3]">Interesses</h3>

            <div className="space-y-2">
              <Label htmlFor="interesse">Tem interesse em algum tema para o próximo mês?</Label>
              <Input 
                id="interesse"
                value={formData.interesse_mes}
                onChange={(e) => setFormData({...formData, interesse_mes: e.target.value})}
                placeholder="Ex: Dia dos Pais, Batizado, Casamento..."
                className="rounded-xl border-[#FBCFE8]"
              />
            </div>

            <div className="space-y-3">
              <Label>Com um passo a passo completo você começaria?</Label>
              <RadioGroup 
                onValueChange={(v) => setFormData({...formData, com_passo_a_passo_comecaria: v})}
                className="flex flex-col space-y-2"
                required
              >
                <div className="flex items-center space-x-2 bg-[#FDF2F8] p-3 rounded-xl border border-[#FBCFE8]">
                  <RadioGroupItem value="sim" id="pp-sim" />
                  <Label htmlFor="pp-sim" className="flex-1 cursor-pointer">Com certeza!</Label>
                </div>
                <div className="flex items-center space-x-2 bg-[#FDF2F8] p-3 rounded-xl border border-[#FBCFE8]">
                  <RadioGroupItem value="nao" id="pp-nao" />
                  <Label htmlFor="pp-nao" className="flex-1 cursor-pointer">Talvez...</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="aprender">O que mais gostaria de aprender?</Label>
              <Textarea 
                id="aprender"
                value={formData.gostaria_aprender}
                onChange={(e) => setFormData({...formData, gostaria_aprender: e.target.value})}
                placeholder="Técnicas, ferramentas, vendas..."
                className="rounded-xl border-[#FBCFE8]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="equip">Quais equipamentos você já tem?</Label>
              <Input 
                id="equip"
                value={formData.equipamentos}
                onChange={(e) => setFormData({...formData, equipamentos: e.target.value})}
                placeholder="Ex: Impressora, Silhouette, Tesoura..."
                className="rounded-xl border-[#FBCFE8]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ajuda">Que tipo de conteúdo mais te ajudaria hoje?</Label>
              <Textarea 
                id="ajuda"
                value={formData.conteudo_ajudaria}
                onChange={(e) => setFormData({...formData, conteudo_ajudaria: e.target.value})}
                placeholder="Dicas rápidas, vídeos longos, moldes grátis..."
                className="rounded-xl border-[#FBCFE8]"
              />
            </div>
          </div>

          <div className="space-y-6 pt-4">
            <div className="bg-[#FDF2F8] p-6 rounded-3xl border-2 border-[#F9A8D4] space-y-4">
              <div className="flex items-center gap-2 text-[#BE185D] font-bold">
                <Heart className="h-5 w-5 fill-current" />
                SURPRESA!
              </div>
              <Label className="text-lg text-[#831843]">Quer receber um mimo exclusivo no seu WhatsApp?</Label>
              <RadioGroup 
                onValueChange={(v) => setFormData({...formData, quer_mimo_whatsapp: v})}
                className="flex space-x-4"
                required
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="sim" id="mimo-sim" />
                  <Label htmlFor="mimo-sim" className="cursor-pointer font-bold text-[#EC4899]">SIM! 😍</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="nao" id="mimo-nao" />
                  <Label htmlFor="mimo-nao" className="cursor-pointer">Não, obrigada.</Label>
                </div>
              </RadioGroup>
            </div>
          </div>

          <Button 
            type="submit" 
            disabled={loading}
            className="w-full bg-[#EC4899] hover:bg-[#DB2777] text-white rounded-2xl py-8 text-xl font-bold shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            {loading ? (
              "Enviando..."
            ) : (
              <span className="flex items-center gap-2">
                Enviar Minhas Respostas
                <Send className="h-5 w-5" />
              </span>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default Pesquisa;
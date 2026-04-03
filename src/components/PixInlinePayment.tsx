import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Copy, Check, Loader2, QrCode, Clock, CheckCircle2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { PLANS, PlanKey } from "@/lib/stripe";

interface PixPaymentData {
  qr_code: string;
  qr_code_base64: string;
  payment_id: number;
  amount: number;
  expiration: string;
}

export interface PixInlinePaymentProps {
  planKey: PlanKey;
  couponCode?: string | null;
  isRenewal?: boolean;
  onBack: () => void;
  onPaymentConfirmed?: () => void;
}

const PixInlinePayment = ({ planKey, couponCode, isRenewal, onBack, onPaymentConfirmed }: PixInlinePaymentProps) => {
  const { refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [pixData, setPixData] = useState<PixPaymentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<"pending" | "approved" | "error">("pending");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollCountRef = useRef(0);

  const plan = PLANS[planKey];

  // Create Pix payment
  useEffect(() => {
    const createPayment = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data, error: fnError } = await supabase.functions.invoke("create-pix-payment", {
          body: { planKey, couponCode: couponCode || null, isRenewal: !!isRenewal },
        });
        if (fnError) throw fnError;
        if (data?.error) throw new Error(data.error);
        setPixData(data);
      } catch (err: any) {
        console.error("Pix payment error:", err);
        setError(err.message || "Erro ao gerar pagamento Pix");
      } finally {
        setLoading(false);
      }
    };
    createPayment();
  }, [planKey, couponCode]);

  // Store initial profile expiry to detect changes
  const initialExpiryRef = useRef<string | null>(null);

  useEffect(() => {
    // Capture the profile expiry at mount time so we can detect when it changes
    const captureInitial = async () => {
      try {
        const { data: p } = await supabase
          .from("profiles")
          .select("plan_expires_at")
          .single();
        initialExpiryRef.current = p?.plan_expires_at || null;
      } catch { /* ignore */ }
    };
    captureInitial();
  }, []);

  // Poll for payment status
  const checkPaymentStatus = useCallback(async () => {
    if (!pixData?.payment_id) return;
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("plan_type, plan_expires_at, status, active")
        .single();

      if (!profile) return;

      // Only consider payment confirmed if plan_expires_at actually changed
      // compared to when we started the payment flow
      const currentExpiry = profile.plan_expires_at;
      const initialExpiry = initialExpiryRef.current;

      const expiryChanged = currentExpiry !== initialExpiry;

      if (
        expiryChanged &&
        profile.status === "aprovado" &&
        profile.active === true &&
        profile.plan_expires_at &&
        new Date(profile.plan_expires_at) > new Date()
      ) {
        setPaymentStatus("approved");
        if (pollRef.current) clearInterval(pollRef.current);
        await refreshProfile();
        toast.success("Pagamento confirmado! 🎉");
        if (onPaymentConfirmed) {
          onPaymentConfirmed();
        } else {
          setTimeout(() => navigate("/", { replace: true }), 2000);
        }
      }
    } catch {
      // ignore polling errors
    }
  }, [pixData, planKey, refreshProfile, navigate, onPaymentConfirmed]);

  useEffect(() => {
    if (!pixData || paymentStatus === "approved") return;

    pollRef.current = setInterval(() => {
      pollCountRef.current += 1;
      // Poll for 10 minutes max (120 * 5s)
      if (pollCountRef.current > 120) {
        if (pollRef.current) clearInterval(pollRef.current);
        return;
      }
      checkPaymentStatus();
    }, 5000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [pixData, paymentStatus, checkPaymentStatus]);

  const handleCopy = async () => {
    if (!pixData?.qr_code) return;
    try {
      await navigator.clipboard.writeText(pixData.qr_code);
      setCopied(true);
      toast.success("Código Pix copiado!");
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toast.error("Erro ao copiar");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center gap-4">
        <Loader2 className="h-10 w-10 animate-spin" style={{ color: '#F48FB1' }} />
        <p className="text-sm" style={{ color: '#aaa' }}>Gerando QR Code Pix...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[300px] flex flex-col items-center justify-center gap-4 text-center px-4">
        <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.15)' }}>
          <QrCode className="h-8 w-8 text-red-400" />
        </div>
        <p className="text-sm" style={{ color: '#ef4444' }}>{error}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onBack} style={{ borderColor: 'rgba(233,30,99,0.3)', color: '#F48FB1' }}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
        </div>
      </div>
    );
  }

  if (paymentStatus === "approved") {
    return (
      <div className="min-h-[300px] flex flex-col items-center justify-center gap-4 text-center animate-fade-in">
        <div className="w-20 h-20 rounded-full flex items-center justify-center" style={{ background: 'rgba(34,197,94,0.15)' }}>
          <CheckCircle2 className="h-10 w-10 text-green-400" />
        </div>
        <h2 className="text-xl font-bold" style={{ color: '#F5F5F5' }}>Pagamento confirmado!</h2>
        <p className="text-sm" style={{ color: '#aaa' }}>Seu plano {plan.name} foi ativado. Redirecionando...</p>
        <Loader2 className="h-5 w-5 animate-spin" style={{ color: '#F48FB1' }} />
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto text-center">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 mb-6 text-sm transition-colors hover:opacity-80"
        style={{ color: '#aaa' }}
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar aos planos
      </button>

      <div className="rounded-2xl p-6" style={{ background: '#1E1E1E', border: '1px solid rgba(233,30,99,0.2)' }}>
        <h2 className="text-lg font-bold mb-1" style={{ color: '#F5F5F5' }}>
          Pagar com Pix
        </h2>
        <p className="text-sm mb-4" style={{ color: '#aaa' }}>
          Plano {plan.name} — <span className="font-semibold" style={{ color: '#F48FB1' }}>
            R$ {(pixData?.amount ?? plan.priceAmount).toFixed(2).replace('.', ',')}
          </span>
        </p>

        {/* QR Code */}
        {pixData?.qr_code_base64 && (
          <div className="mb-4 flex justify-center">
            <div className="rounded-xl p-3" style={{ background: '#fff' }}>
              <img
                src={`data:image/png;base64,${pixData.qr_code_base64}`}
                alt="QR Code Pix"
                className="w-48 h-48"
              />
            </div>
          </div>
        )}

        {/* Copy code */}
        <div className="mb-4">
          <p className="text-xs mb-2" style={{ color: '#aaa' }}>Ou copie o código Pix:</p>
          <div
            className="rounded-xl p-3 text-xs font-mono break-all max-h-20 overflow-y-auto"
            style={{ background: '#121212', color: '#ccc', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            {pixData?.qr_code}
          </div>
          <Button
            onClick={handleCopy}
            className="w-full mt-3 h-11 rounded-xl font-semibold text-sm border-0 gap-2"
            style={{ background: copied ? '#22c55e' : '#E91E63', color: '#fff' }}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copiado!" : "Copiar código Pix"}
          </Button>
        </div>

        {/* Status */}
        <div
          className="flex items-center justify-center gap-2 rounded-xl py-3 px-4"
          style={{ background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.2)' }}
        >
          <Clock className="h-4 w-4 animate-pulse" style={{ color: '#fbbf24' }} />
          <span className="text-sm" style={{ color: '#fbbf24' }}>Aguardando pagamento...</span>
        </div>

        <p className="text-xs mt-4" style={{ color: '#666' }}>
          O pagamento será confirmado automaticamente em alguns segundos após a transferência.
        </p>
      </div>
    </div>
  );
};

export default PixInlinePayment;

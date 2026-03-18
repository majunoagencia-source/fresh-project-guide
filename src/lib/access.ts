export interface AccessProfile {
  status: string;
  active?: boolean | null;
  plan_type: string;
  plan_expires_at?: string | null;
}

const PAID_PLANS = new Set(["mensal", "semestral", "anual"]);
const CALCULATOR_PLANS = new Set(["semestral", "anual"]);

const normalizePlan = (planType?: string | null) => (planType || "").trim().toLowerCase();

export const hasPaidAccessPlan = (profile?: AccessProfile | null) => {
  return PAID_PLANS.has(normalizePlan(profile?.plan_type));
};

export const hasCalculatorAccess = (profile?: AccessProfile | null, isAdmin = false) => {
  if (isAdmin) return true;
  return CALCULATOR_PLANS.has(normalizePlan(profile?.plan_type));
};

export const isApprovedActiveProfile = (profile?: AccessProfile | null) => {
  return Boolean(profile && profile.status === "aprovado" && profile.active !== false);
};

export const canAccessProtectedContent = (profile?: AccessProfile | null, isAdmin = false) => {
  if (isAdmin) return true;
  return isApprovedActiveProfile(profile) && hasPaidAccessPlan(profile);
};

export const getAccessBlockReason = (profile?: AccessProfile | null) => {
  if (!profile) return "missing_profile" as const;
  if (!isApprovedActiveProfile(profile)) return "inactive" as const;
  if (!hasPaidAccessPlan(profile)) return "missing_plan" as const;
  return null;
};

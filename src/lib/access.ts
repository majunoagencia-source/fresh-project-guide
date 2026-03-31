export interface AccessProfile {
  status: string;
  active?: boolean | null;
  plan_type: string;
  plan_expires_at?: string | null;
}

const PAID_PLANS = new Set(["mensal", "semestral", "anual"]);
const CALCULATOR_PLANS = new Set(["semestral", "anual"]);

/** Grace period in days after plan_expires_at before revoking access */
const EXPIRATION_GRACE_DAYS = 0;

const normalizePlan = (planType?: string | null) => (planType || "").trim().toLowerCase();

export const hasPaidAccessPlan = (profile?: AccessProfile | null) => {
  return PAID_PLANS.has(normalizePlan(profile?.plan_type));
};

export const hasCalculatorAccess = (profile?: AccessProfile | null, isAdmin = false) => {
  if (isAdmin) return true;
  return CALCULATOR_PLANS.has(normalizePlan(profile?.plan_type));
};

export const isPlanExpired = (profile?: AccessProfile | null) => {
  if (!profile?.plan_expires_at) {
    // Paid plan without expiration date = expired (admin forgot to set date)
    return PAID_PLANS.has(normalizePlan(profile?.plan_type));
  }
  const expiresAt = new Date(profile.plan_expires_at);
  if (EXPIRATION_GRACE_DAYS > 0) {
    const graceEnd = new Date(expiresAt.getTime() + EXPIRATION_GRACE_DAYS * 24 * 60 * 60 * 1000);
    return new Date() > graceEnd;
  }
  return new Date() > expiresAt;
};

export const isApprovedActiveProfile = (profile?: AccessProfile | null) => {
  return Boolean(profile && profile.status === "aprovado" && profile.active !== false);
};

export const canAccessProtectedContent = (profile?: AccessProfile | null, isAdmin = false) => {
  if (isAdmin) return true;
  if (!isApprovedActiveProfile(profile)) return false;
  if (!hasPaidAccessPlan(profile)) return false;
  if (isPlanExpired(profile)) return false;
  return true;
};

export const getAccessBlockReason = (profile?: AccessProfile | null) => {
  if (!profile) return "missing_profile" as const;
  if (!isApprovedActiveProfile(profile)) return "inactive" as const;
  if (!hasPaidAccessPlan(profile)) return "missing_plan" as const;
  if (isPlanExpired(profile)) return "expired" as const;
  return null;
};

export interface AccessProfile {
  status: string;
  active?: boolean | null;
  plan_type: string;
  plan_expires_at?: string | null;
}

export const hasPaidAccessPlan = (profile?: AccessProfile | null) => {
  return Boolean(profile?.plan_type && profile.plan_type !== "free");
};

export const isApprovedActiveProfile = (profile?: AccessProfile | null) => {
  return Boolean(profile && profile.status === "aprovado" && profile.active !== false);
};

export const canAccessProtectedContent = (profile?: AccessProfile | null, isAdmin = false) => {
  if (isAdmin) return true;
  return hasPaidAccessPlan(profile) && isApprovedActiveProfile(profile);
};

export const getAccessBlockReason = (profile?: AccessProfile | null) => {
  if (!profile) return "missing_profile" as const;
  if (!hasPaidAccessPlan(profile)) return "missing_plan" as const;
  if (!isApprovedActiveProfile(profile)) return "inactive" as const;
  return null;
};

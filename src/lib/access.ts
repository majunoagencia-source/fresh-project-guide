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

export const isPlanExpired = (profile?: AccessProfile | null) => {
  if (!profile?.plan_expires_at) {
    // Paid plan without expiration date = expired (safety measure)
    return PAID_PLANS.has(normalizePlan(profile?.plan_type));
  }
  const expiresAt = new Date(profile.plan_expires_at);
  // Bloqueio imediato — sem grace period
  return new Date() > expiresAt;
};

export const isApprovedActiveProfile = (profile?: AccessProfile | null) => {
  return Boolean(profile && profile.status === "aprovado" && profile.active !== false);
};

/**
 * Checks if user can access the general platform (subscription-based).
 * For course-specific access, use canAccessCourse() which also checks individual purchases.
 */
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

/**
 * Check if a specific course purchase is still valid.
 */
export interface CoursePurchase {
  course_id: string;
  lifetime: boolean;
  expires_at: string | null;
}

export const isCoursePurchaseValid = (purchase: CoursePurchase) => {
  if (purchase.lifetime) return true;
  if (!purchase.expires_at) return false;
  return new Date() <= new Date(purchase.expires_at);
};

/**
 * Check if user has a valid individual purchase for a given course.
 */
export const hasValidCoursePurchase = (
  courseId: string,
  purchases: CoursePurchase[]
) => {
  const purchase = purchases.find((p) => p.course_id === courseId);
  if (!purchase) return false;
  return isCoursePurchaseValid(purchase);
};

/**
 * Hybrid access check: subscription OR individual purchase.
 */
export const canAccessCourse = (
  courseId: string,
  profile: AccessProfile | null | undefined,
  isAdmin: boolean,
  purchases: CoursePurchase[]
) => {
  if (isAdmin) return true;
  // Active subscription grants access to all courses
  if (canAccessProtectedContent(profile, false)) return true;
  // Check individual purchase for this specific course
  if (!isApprovedActiveProfile(profile)) return false;
  return hasValidCoursePurchase(courseId, purchases);
};

import { PLANS, PlanKey } from "@/lib/stripe";

const AUTO_CHECKOUT_PARAM = "startCheckout";

export const isValidPlanKey = (value: string | null): value is PlanKey => {
  return !!value && value in PLANS;
};

export const buildAuthPlanPath = (path: "/login" | "/signup", planKey: PlanKey) => {
  return `${path}?plan=${planKey}`;
};

export const buildPlanSelectionPath = (planKey?: PlanKey | null) => {
  return planKey ? `/planos?plan=${planKey}` : "/planos";
};

export const buildCheckoutRedirectPath = (planKey?: PlanKey | null) => {
  const basePath = buildPlanSelectionPath(planKey);
  return basePath.includes("?") ? `${basePath}&${AUTO_CHECKOUT_PARAM}=1` : `${basePath}?${AUTO_CHECKOUT_PARAM}=1`;
};

export const shouldAutoStartCheckout = (searchParams: URLSearchParams) => {
  return searchParams.get(AUTO_CHECKOUT_PARAM) === "1";
};


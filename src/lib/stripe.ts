export const PLANS = {
  semestral: {
    name: "Semestral",
    price: "R$ 149,90",
    priceAmount: 149.90,
    interval: "semestre",
    highlight: true,
    badge: "Mais Popular",
    savings: "Economize 16%",
  },
  anual: {
    name: "Anual",
    price: "R$ 249,90",
    priceAmount: 249.90,
    interval: "ano",
    highlight: false,
    savings: "Economize 30%",
  },
} as const;

export type PlanKey = keyof typeof PLANS;

// Allowlist used by every UI component. Never use Object.keys(PLANS) directly.
export const ACTIVE_PLAN_KEYS: PlanKey[] = ["semestral", "anual"];

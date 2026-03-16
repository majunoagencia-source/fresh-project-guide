export const PLANS = {
  mensal: {
    name: "Mensal",
    price: "R$ 29,90",
    priceAmount: 29.90,
    interval: "mês",
    highlight: false,
  },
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

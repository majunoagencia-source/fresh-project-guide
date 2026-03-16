export const PLANS = {
  mensal: {
    name: "Mensal",
    price: "R$ 29,90",
    priceAmount: 29.90,
    interval: "mês",
    priceId: "price_1TBdhCHDvtAjcxmbVYdFmLEN",
    productId: "prod_U9xcGmsVZBx2vJ",
    highlight: false,
  },
  semestral: {
    name: "Semestral",
    price: "R$ 149,90",
    priceAmount: 149.90,
    interval: "semestre",
    priceId: "price_1TBdiwHDvtAjcxmbYCP3bRwa",
    productId: "prod_U9xelQI3nhwZaq",
    highlight: true,
    badge: "Mais Popular",
    savings: "Economize 16%",
  },
  anual: {
    name: "Anual",
    price: "R$ 249,90",
    priceAmount: 249.90,
    interval: "ano",
    priceId: "price_1TBdkgHDvtAjcxmbvFsIeYdG",
    productId: "prod_U9xgYgytMOHopb",
    highlight: false,
    savings: "Economize 30%",
  },
} as const;

export type PlanKey = keyof typeof PLANS;

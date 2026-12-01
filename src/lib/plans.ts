export type Plan = {
  id: string;
  name: string;
  price: number;
  priceLabel: string;
  tagline: string;
  features: string[];
  highlight?: boolean;
};

export const PLANS: Plan[] = [
  {
    id: "student",
    name: "Student",
    price: 99,
    priceLabel: "₹99",
    tagline: "For students on a budget",
    features: ["200 messages / month", "Standard response speed", "Chat history", "Email support"],
  },
  {
    id: "basic",
    name: "Basic",
    price: 199,
    priceLabel: "₹199",
    tagline: "For everyday use",
    features: ["1,000 messages / month", "Standard response speed", "Chat history", "Web search", "Email support"],
  },
  {
    id: "premium",
    name: "Premium",
    price: 299,
    priceLabel: "₹299",
    tagline: "Most popular choice",
    features: ["5,000 messages / month", "Faster response speed", "Chat history", "Web search", "File uploads", "Priority support"],
    highlight: true,
  },
  {
    id: "pro",
    name: "Pro",
    price: 599,
    priceLabel: "₹599",
    tagline: "For power users",
    features: ["20,000 messages / month", "Fastest response speed", "Chat history", "Web search", "File uploads", "Early access features", "Priority support"],
  },
  {
    id: "team",
    name: "Team",
    price: 1999,
    priceLabel: "₹1,999",
    tagline: "For teams and businesses",
    features: ["Unlimited messages", "Fastest response speed", "Shared chat history", "Web search", "File uploads", "Team collaboration", "Dedicated support"],
  },
];

export function getPlan(id: string): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

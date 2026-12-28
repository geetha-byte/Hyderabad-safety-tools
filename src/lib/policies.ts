// Shown until an administrator saves a version from Admin > Policies.
export const policies = {
  shipping: {
    title: "Shipping & Returns",
    body: "We deliver across India. Shipping charges and timelines are shown at checkout. Contact us within 7 days of delivery for damaged or incorrect items.",
  },
  privacy: {
    title: "Privacy Policy",
    body: "We only use your details to process enquiries and orders. We never sell your personal information.",
  },
  terms: {
    title: "Terms & Conditions",
    body: "Prices and availability may change without notice. Product images are representative. Bulk pricing is subject to written quotation.",
  },
} as const;

export type PolicyKey = keyof typeof policies;
export const policyKeys = Object.keys(policies) as PolicyKey[];
export type SavedPolicies = Partial<Record<PolicyKey, { body: string; updatedAt: string }>>;

export const policyDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" });

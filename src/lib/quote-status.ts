export const quoteStatuses = ["new", "contacted", "completed", "cancelled"] as const;
export type QuoteStatus = (typeof quoteStatuses)[number];

export const quoteStatusNames: Record<QuoteStatus, string> = {
  new: "New",
  contacted: "Contacted",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const quoteStatusClass: Record<QuoteStatus, string> = {
  new: "bg-accent text-accent-foreground",
  contacted: "bg-primary text-primary-foreground",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-muted text-muted-foreground",
};

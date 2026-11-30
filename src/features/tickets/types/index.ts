export interface Order {
  id: string;
  createdAt: string;
  status: string;
  type: "BUY" | "SELL";
  totalPrice: number;
  botId?: string | null;
  bot?: { id?: string; name?: string | null } | null;
  items?: {
    id: string;
    name: string;
    price: number;
    iconUrl?: string | null;
  }[];
}

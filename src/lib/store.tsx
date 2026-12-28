import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { accountQueryOptions } from "@/lib/account";
import { saveMyBasketFn } from "@/lib/local-customers.functions";

import { addCartLine, cartLineKey, type CartLine } from "@/lib/product-options";
export type { CartLine } from "@/lib/product-options";
import { StoreContext, type Store } from "@/lib/store-context";
export { useStore } from "@/lib/store-context";

// Joins two carts; the same product, size and colour keeps the larger quantity.
function mergeCarts(first: CartLine[], second: CartLine[]) {
  const lines = new Map(first.map((line) => [cartLineKey(line), line]));
  for (const line of second) {
    const known = lines.get(cartLineKey(line));
    if (!known || known.qty < line.qty) lines.set(cartLineKey(line), line);
  }
  return [...lines.values()];
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [wishlist, setWish] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setCart(JSON.parse(localStorage.getItem("hst-cart") || "[]"));
      setWish(JSON.parse(localStorage.getItem("hst-wish") || "[]"));
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem("hst-cart", JSON.stringify(cart));
  }, [cart, ready]);
  useEffect(() => {
    if (ready) localStorage.setItem("hst-wish", JSON.stringify(wishlist));
  }, [wishlist, ready]);
  // Logged-in customers: the cart and wishlist follow the account.
  const { data: account } = useQuery(accountQueryOptions);
  const accountId = account?.id;
  const syncedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!account) {
      syncedFor.current = null;
      if (account === null) {
        // Logged out: what is added now is joined with the account at the next login.
        localStorage.removeItem("hst-user");
        localStorage.removeItem("hst-unsaved");
      }
      return;
    }
    if (!ready || syncedFor.current === account.id) return;
    syncedFor.current = account.id;
    if (localStorage.getItem("hst-user") !== account.id) {
      // First time on this browser: keep what is here and what is in the account.
      setCart((here) => mergeCarts(account.cart, here));
      setWish((here) => [...new Set([...account.wishlist, ...here])]);
      localStorage.setItem("hst-user", account.id);
    } else if (!localStorage.getItem("hst-unsaved")) {
      setCart(account.cart);
      setWish(account.wishlist);
    }
  }, [account, ready]);
  useEffect(() => {
    if (!accountId || syncedFor.current !== accountId) return;
    localStorage.setItem("hst-unsaved", "1");
    const timer = setTimeout(() => {
      saveMyBasketFn({ data: { cart, wishlist } })
        .then(() => localStorage.removeItem("hst-unsaved"))
        .catch(() => undefined);
    }, 500);
    return () => clearTimeout(timer);
  }, [accountId, cart, wishlist]);

  const same = (l: CartLine, id: string, size?: string, colour?: string) =>
    cartLineKey(l) === cartLineKey({ id, size, colour });
  const value: Store = {
    cart,
    wishlist,
    add: (id, qty = 1, size, colour) => setCart((c) => addCartLine(c, { id, qty, size, colour })),
    setQty: (id, size, qty, colour) =>
      setCart((c) =>
        c.map((l) => (same(l, id, size, colour) ? { ...l, qty: Math.max(1, qty) } : l)),
      ),
    remove: (id, size, colour) => setCart((c) => c.filter((l) => !same(l, id, size, colour))),
    toggleWish: (id) => setWish((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id])),
    clear: () => {
      localStorage.removeItem("hst-user");
      localStorage.removeItem("hst-unsaved");
      setCart([]);
      setWish([]);
    },
    count: cart.reduce((n, l) => n + l.qty, 0),
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
export const WHATSAPP = "https://wa.me/918978433246"; // placeholder until real number is provided

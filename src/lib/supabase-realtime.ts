import { getSupabaseClient } from "@/integrations/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

export function subscribeToShopsRealtime(
  onChange: (payload: { eventType: string; new: Record<string, unknown> }) => void
): RealtimeChannel | null {
  const client = getSupabaseClient();
  if (!client) return null;
  return client
    .channel("public-shops-availability")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "shops",
      },
      (payload) =>
        onChange({
          eventType: payload.eventType,
          new: (payload.new || {}) as Record<string, unknown>,
        })
    )
    .subscribe();
}

export function subscribeToShopProducts(
  shopId: string,
  onChange: () => void
): RealtimeChannel | null {
  const client = getSupabaseClient();
  if (!client) return null;
  return client
    .channel(`shop-products-${shopId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "shop_products",
        filter: `shop_id=eq.${shopId}`,
      },
      onChange
    )
    .subscribe();
}

export function subscribeToShopOrders(
  shopId: string,
  onChange: (payload: { eventType: string; new: Record<string, unknown> }) => void
): RealtimeChannel | null {
  const client = getSupabaseClient();
  if (!client) return null;
  return client
    .channel(`shop-orders-${shopId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "orders",
        filter: `shop_id=eq.${shopId}`,
      },
      (payload) => onChange({ eventType: payload.eventType, new: payload.new as Record<string, unknown> })
    )
    .subscribe();
}

export function subscribeToOrderTracking(
  orderId: string,
  onUpdate: () => void
): RealtimeChannel | null {
  const client = getSupabaseClient();
  if (!client) return null;
  return client
    .channel(`track-order-${orderId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "order_status_events",
        filter: `order_id=eq.${orderId}`,
      },
      onUpdate
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "orders",
        filter: `id=eq.${orderId}`,
      },
      onUpdate
    )
    .subscribe();
}

/**
 * Formats the WhatsApp order alert sent from customer to shop owner (`wa.me/91<shop_phone>`),
 * including validated customer name, +91 phone, direct chat link, map pin, cuts/weights & payment status.
 */
export function formatFissoFishWhatsAppUrl(params: {
  shopPhone: string;
  invoiceNo: string;
  customerName: string;
  customerPhone10: string;
  address: string;
  landmark?: string;
  lat?: number;
  lng?: number;
  items: Array<{ fishName: string; category: string; cutStyle: string; grossGrams: number; netGrams: number; lineTotal: number }>;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
}): string {
  const shopDigits = params.shopPhone.replace(/\D/g, "").slice(-10);
  const custDigits = params.customerPhone10.replace(/\D/g, "").slice(-10);
  const pinLine =
    params.lat && params.lng ? `\nPin: https://maps.google.com/?q=${params.lat},${params.lng}` : "";
  const itemsText = params.items
    .map(
      (i) =>
        `• ${i.fishName} (${i.category}) — ${i.cutStyle} • ${i.grossGrams}g → ~${i.netGrams}g net • ₹${i.lineTotal}`
    )
    .join("\n");

  const msg = `*New FissoFish Order #${params.invoiceNo}*

Customer: ${params.customerName}
Phone: +91${custDigits}
Call / WhatsApp: https://wa.me/91${custDigits}

Address: ${params.address}${params.landmark ? ` (${params.landmark})` : ""}${pinLine}

*Items:*
${itemsText}

*Total: ₹${params.totalAmount}*
Payment: ${params.paymentMethod.toUpperCase()} (${params.paymentStatus.toUpperCase()})

Manage in FissoFish Partner`;

  return `https://wa.me/91${shopDigits}?text=${encodeURIComponent(msg)}`;
}

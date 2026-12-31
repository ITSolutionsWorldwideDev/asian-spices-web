// apps/web/components/ui/CheckoutStatus.tsx

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import RetryPaymentButton from "@/components/features/checkout/RetryPaymentButton";
import OrderTimeline from "@/components/ui/OrderTimeline";
import OrderSummaryReadOnly from "./OrderSummaryReadOnly";

import { useLoaderStore } from "@/store/useLoaderStore";
import { useCartStore } from "@/store/useCartStore";
import { toGa4Item, trackPurchase } from "@/lib/seo/ecommerce";

interface Order {
  id: string;
  order_number: string;

  subtotal_amount: number;
  tax_amount: number;
  shipping_amount: number;
  total_amount: number;

  order_status: string;
  payment_status: "pending" | "paid" | "failed";
  payment_method: string;
  transaction_id: string;

  cart_items: any[];
  customer_email: string;
  customer_phone?: string | null;
  customer_external_id?: string | null;
  shipping_method: "standard" | "express" | "overnight";
}

export default function CheckoutStatus({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const isInitialFetch = useRef(true);
  const claimedOrderIdRef = useRef<string | null>(null);

  const { show, hide } = useLoaderStore();
  const { clearCart } = useCartStore();

  useEffect(() => {
    let interval: NodeJS.Timeout;

    const fetchOrder = async () => {
      try {
        if (isInitialFetch.current) {
          show("Checking payment status...");
        }

        const res = await fetch(`/api/get-order?orderId=${orderId}`);
        const data = await res.json();

        if (data.success && data.order) {
          setOrder(data.order);

          // Stop polling when payment is no longer pending
          if (data.order.payment_status !== "pending") {
            clearInterval(interval);
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (isInitialFetch.current) {
          isInitialFetch.current = false;
          setLoading(false);
          hide();
        }
      }
    };

    fetchOrder();

    // ✅ only poll if still pending
    interval = setInterval(fetchOrder, 5000);

    return () => clearInterval(interval);
  }, [orderId]);

  useEffect(() => {
    try {
      sessionStorage.removeItem("pendingCheckoutOrderId");
    } catch {}
  }, []);

  useEffect(() => {
    if (order?.payment_status !== "paid" || !order?.id) return;

    clearCart();

    if (claimedOrderIdRef.current === order.id) return;
    claimedOrderIdRef.current = order.id;

    const items = (order.cart_items || [])
      .filter((item: any) => item?.id && item?.title)
      .map((item: any) =>
        toGa4Item({
          id: item.id,
          name: item.title,
          category: item.category_slug,
          price: Number(item.price) || 0,
          quantity: Number(item.quantity) || 1,
        }),
      );

    if (items.length === 0) return;

    const firePurchaseIfUnclaimed = async () => {
      let shouldTrack = true;

      try {
        const res = await fetch("/api/orders/claim-ga", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: order.id }),
        });

        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data && data.shouldTrack === false) {
            shouldTrack = false;
          }
        }
      } catch {
        // Network failure falls back to browser localStorage/sessionStorage guard in trackPurchase
      }

      if (!shouldTrack) return;

      trackPurchase({
        transactionId: order.order_number || order.id,
        value: Number(order.total_amount) || 0,
        tax: Number(order.tax_amount) || 0,
        shipping: Number(order.shipping_amount) || 0,
        items,
        email: order.customer_email || null,
        phone: order.customer_phone || null,
        externalId: order.customer_external_id || null,
      });
    };

    firePurchaseIfUnclaimed();
  }, [order?.payment_status, order, clearCart]);

  if (loading) {
    return (
      <div
        className="notranslate flex flex-col items-center justify-center p-12"
        translate="no"
      >
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mb-4" />
        <p className="text-gray-600 font-medium">
          Loading your order status details...
        </p>
      </div>
    );
  }

  if (!order) {
    return (
      <p className="notranslate text-center text-red-500 font-medium" translate="no">
        Order tracking details not found.
      </p>
    );
  }

  // =========================
  // UI STATES
  // =========================

  if (order.payment_status === "paid") {
    return (
      <div className="notranslate bg-green-50 border p-6 rounded" translate="no">
        <h2 className="text-green-700 text-xl font-bold">
          ✅ Payment Successful
        </h2>
        <p className="mb-4">Order #{order.order_number} has been confirmed.</p>

        <OrderSummaryReadOnly
          items={order.cart_items}
          shippingMethod={order.shipping_method}
          subtotal={order.subtotal_amount}
          tax={order.tax_amount}
          shipping={order.shipping_amount}
          total={order.total_amount}
        />
      </div>
    );
  }

  if (order.payment_status === "failed") {
    return (
      <div className="notranslate bg-red-50 border p-6 rounded" translate="no">
        <h2 className="text-red-700 text-xl font-bold mb-2">
          ❌ Payment Failed
        </h2>
        <p className="text-red-700 mb-4">
          Your processing transaction authorization request was declined.
        </p>

        <OrderTimeline status={order.payment_status} />
        <div className="mt-4">
          <RetryPaymentButton
            orderId={order.id}
            amount={order.total_amount}
            email={order.customer_email || ""}
            paymentMethod={
              order.payment_method === "paypal" ? "paypal" : "paynl"
            }
          />
        </div>
      </div>
    );
  }

  // default = pending
  return (
    <div className="notranslate bg-yellow-50 border p-6 rounded" translate="no">
      <h2 className="text-yellow-700 text-xl font-bold flex items-center gap-2">
        ⏳ Awaiting Settlement Authorization
      </h2>
      {/* Payment Pending */}

      <p>
        We are waiting for confirmation from{" "}
        <strong>
          {order.payment_method === "paypal" ? "PayPal" : "Pay.nl"}
        </strong>
        .
      </p>
      <p className="text-xs mt-1 text-gray-500">
        This interface updates automatically as soon as confirmation resolves.
      </p>

      {/* <p className="text-sm mt-2 text-gray-600 mb-2">
        This page will update automatically.
      </p> */}

      <OrderSummaryReadOnly
        items={order.cart_items}
        shippingMethod={order.shipping_method}
        subtotal={order.subtotal_amount}
        tax={order.tax_amount}
        shipping={order.shipping_amount}
        total={order.total_amount}
      />

      <OrderTimeline status={order.payment_status} />
    </div>
  );
}

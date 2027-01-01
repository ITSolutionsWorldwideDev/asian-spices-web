import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { webAuthOptions } from "@/core/auth";
import { calculateDiscountRules } from "@/lib/commerce/discount-rules";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(webAuthOptions);
    const body = await req.json();
    const items = Array.isArray(body.items) ? body.items : [];

    const result = await calculateDiscountRules({
      items: items.map((item: any) => ({
        id: String(item.id || item.product_id || ""),
        quantity: Number(item.quantity || 0),
        unitPrice: Number(item.unitPrice ?? item.base_price ?? item.price ?? 0),
        category_id: item.category_id || null,
      })),
      couponCode: body.couponCode || null,
      customerId: session?.user?.id || null,
      customerEmail: session?.user?.email || body.email || null,
    });

    return NextResponse.json({
      amount: result.amount,
      applied: result.applied,
      freeItems: result.freeItems || [],
      bundleNotices: result.bundleNotices || [],
    });
  } catch (error) {
    console.error("[Discount rules]", error);
    return NextResponse.json({
      amount: 0,
      applied: [],
      freeItems: [],
      bundleNotices: [],
    });
  }
}

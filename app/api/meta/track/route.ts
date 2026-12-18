import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { webAuthOptions } from "@/core/auth";
import {
  extractMetaBrowserSignals,
  sendMetaCapiEvent,
} from "@/core/meta/conversionsApi";
import type { MetaClientTrackRequest, MetaStandardEventName } from "@/types/meta";

const ALLOWED_EVENTS = new Set<MetaStandardEventName>([
  "ViewContent",
  "AddToCart",
  "InitiateCheckout",
  "Purchase",
]);

/** Relay browser ecommerce events to Meta Conversions API with matching eventId for deduplication. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<MetaClientTrackRequest>;

    if (!body?.eventName || !ALLOWED_EVENTS.has(body.eventName) || !body?.eventId) {
      return NextResponse.json(
        { success: false, error: "Invalid Meta tracking payload" },
        { status: 400 },
      );
    }

    // Enrich with logged-in user email and ID when available so EMQ stays high on ViewContent / AddToCart
    const session = await getServerSession(webAuthOptions).catch(() => null);

    const result = await sendMetaCapiEvent({
      eventName: body.eventName,
      eventId: body.eventId,
      eventSourceUrl: body.eventSourceUrl,
      userData: {
        ...extractMetaBrowserSignals(req),
        email: session?.user?.email || null,
        externalId: session?.user?.id ? String(session.user.id) : null,
      },
      customData: body.customData,
    });

    return NextResponse.json({ success: true, result });
  } catch (err) {
    // Analytics errors should never break the storefront UX
    console.error("[Meta CAPI Track Route Error]:", err);
    return NextResponse.json({ success: false }, { status: 200 });
  }
}

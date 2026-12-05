import { NextResponse } from "next/server";
import { AuthError, requireOrgAccess } from "@/lib/security/auth-context";
import {
  getOrganizationAnalytics,
  resolveDateRange,
} from "@/services/analytics.service";

export async function GET(request: Request) {
  try {
    const ctx = await requireOrgAccess();
    const { searchParams } = new URL(request.url);
    const { from, to } = resolveDateRange({
      preset: searchParams.get("preset"),
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });

    const analytics = await getOrganizationAnalytics(
      ctx.activeOrganization.id,
      from,
      to
    );

    return NextResponse.json(analytics);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load analytics" },
      { status: 500 }
    );
  }
}

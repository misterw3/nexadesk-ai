import { getServerEnv } from "@/lib/env";

export interface MidtransSnapRequest {
  orderId: string;
  grossAmountIdr: number;
  planName: string;
  customerName: string;
  customerEmail: string;
  finishRedirectUrl: string;
}

export interface MidtransSnapResponse {
  token: string;
  redirect_url: string;
}

export async function createMidtransSnapTransaction(
  params: MidtransSnapRequest
): Promise<MidtransSnapResponse> {
  const env = getServerEnv();
  if (!env.MIDTRANS_SERVER_KEY) {
    throw new Error(
      "MIDTRANS_SERVER_KEY belum dikonfigurasi di .env.local."
    );
  }

  const isProd = env.MIDTRANS_IS_PRODUCTION === "true";
  const snapEndpoint = isProd
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";

  const authHeader = Buffer.from(`${env.MIDTRANS_SERVER_KEY}:`).toString(
    "base64"
  );

  const res = await fetch(snapEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: params.orderId,
        gross_amount: params.grossAmountIdr,
      },
      item_details: [
        {
          id: params.planName.toLowerCase(),
          price: params.grossAmountIdr,
          quantity: 1,
          name: `NexaDesk AI - Paket ${params.planName} (1 Bulan)`,
        },
      ],
      customer_details: {
        first_name: params.customerName || "Business Owner",
        email: params.customerEmail,
      },
      callbacks: {
        finish: params.finishRedirectUrl,
      },
    }),
  });

  const data = (await res.json()) as {
    token?: string;
    redirect_url?: string;
    error_messages?: string[];
  };

  if (!res.ok || !data.token || !data.redirect_url) {
    throw new Error(
      data.error_messages?.join(", ") ||
        `Midtrans Snap error (HTTP ${res.status})`
    );
  }

  return {
    token: data.token,
    redirect_url: data.redirect_url,
  };
}

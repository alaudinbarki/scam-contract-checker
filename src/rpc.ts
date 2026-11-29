/** Tiny JSON-RPC-over-fetch client. The only place that touches the network. */

import type { RpcCall } from "./probe.js";

export function makeRpcCall(url: string): RpcCall {
  let id = 0;
  return async (method, params) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
    });
    if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
    const json = (await res.json()) as { result?: unknown; error?: { message?: string } };
    if (json.error) throw new Error(`RPC error: ${json.error.message ?? "unknown"}`);
    return json.result;
  };
}

// Supabase Edge Function: try-on
// Runtime: Deno
// Deps: npm:@genlook/api
//
// Purpose:
//   Proxies the storefront's Virtual Try-On (VTO) calls to Genlook so the
//   GENLOOK_API_KEY never reaches the browser. Accepts multipart FormData
//   from the client, uploads the shopper's person image exactly once (or
//   reuses a previously-issued personImageId), then runs a synchronous
//   try-on render for the requested product.
//
// Deploy:
//   supabase functions deploy try-on --no-verify-jwt
//   supabase secrets set GENLOOK_API_KEY=glk_live_...
//
// Notes on payload contract:
//   The client sends FormData containing:
//     - personImage?   : File (browser File / Blob) — only on first upload
//     - personImageId? : string — cached from a previous response
//     - externalId     : string — storefront product id (stable)
//     - title          : string — product display name
//     - imageUrl       : string — public Supabase Storage URL of the garment
//     - size?          : string — shopper-selected size (echoed back for cache keys)
//     - color?         : string — shopper-selected color (echoed back for cache keys)

import { Genlook } from "npm:@genlook/api";

// -----------------------------------------------------------------------------
// CORS — full preflight + permissive runtime headers (storefront is same-origin
// in production but local dev on Vite needs the wider set).
// -----------------------------------------------------------------------------
const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-auth",
  // Expose so the browser can read these on cross-origin responses
  "Access-Control-Expose-Headers":
    "x-ratelimit-remaining, x-ratelimit-limit, retry-after, content-length",
  "Access-Control-Max-Age": "86400",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      // Edge responses may contain a signed render URL — never cache at proxies
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

// Small helper — pull a trimmed string from FormData, or null if missing.
function field(form: FormData, key: string): string | null {
  const raw = form.get(key);
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// Safely serialise any value for inclusion in an error body (never throws).
function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, (_k, v) =>
      typeof v === "bigint" ? String(v) : v,
    ) ?? String(value);
  } catch {
    try { return String(value); } catch { return "[unserialisable]"; }
  }
}

// Extract a maximally descriptive error message from any thrown value —
// handles Error, DOMException, fetch Response bodies, and Genlook's
// `{ error: { message, code, status } }` shape.
function describeError(err: unknown): string {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (err instanceof Response) {
    return `HTTP ${err.status} ${err.statusText}`;
  }
  if (err instanceof Error) {
    const anyErr = err as Error & {
      message?: string;
      cause?: unknown;
      response?: { status?: number; data?: unknown };
      status?: number;
      code?: string;
      errors?: unknown;
    };
    const parts: string[] = [anyErr.message || err.name || "Error"];
    if (typeof anyErr.status === "number") parts.push(`status=${anyErr.status}`);
    if (anyErr.code) parts.push(`code=${anyErr.code}`);
    if (anyErr.response?.status) {
      parts.push(`response.status=${anyErr.response.status}`);
      if (anyErr.response.data !== undefined) {
        parts.push(`response.data=${safeStringify(anyErr.response.data)}`);
      }
    }
    if (anyErr.cause) parts.push(`cause=${describeError(anyErr.cause)}`);
    return parts.join(" | ");
  }
  if (typeof err === "object") {
    const obj = err as Record<string, unknown>;
    if (obj && typeof obj === "object" && "message" in obj) {
      const msg = String((obj as { message: unknown }).message);
      const rest = { ...obj };
      delete (rest as { message?: unknown }).message;
      return Object.keys(rest).length
        ? `${msg} | ${safeStringify(rest)}`
        : msg;
    }
    return safeStringify(err);
  }
  return String(err);
}

// -----------------------------------------------------------------------------
// Handler
// -----------------------------------------------------------------------------
Deno.serve(async (req: Request) => {
  // Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { error: "method_not_allowed", message: "Only POST is supported." },
      405,
    );
  }

  const apiKey = Deno.env.get("GENLOOK_API_KEY");
  if (!apiKey) {
    return jsonResponse(
      {
        error: "missing_secret",
        message:
          "GENLOOK_API_KEY is not configured on this Supabase project. Run: supabase secrets set GENLOOK_API_KEY=...",
      },
      503,
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch (_err) {
    return jsonResponse(
      {
        error: "invalid_payload",
        message: "Expected multipart/form-data body.",
      },
      400,
    );
  }

  const personImage = form.get("personImage");
  const cachedPersonImageId = field(form, "personImageId");
  const externalId = field(form, "externalId");
  const title = field(form, "title");
  const imageUrl = field(form, "imageUrl");
  const size = field(form, "size");
  const color = field(form, "color");

  // --- Validation -----------------------------------------------------------
  if (!externalId || !title || !imageUrl) {
    return jsonResponse(
      {
        error: "missing_product_fields",
        message:
          "externalId, title and imageUrl (public Supabase Storage) are required.",
      },
      400,
    );
  }

  const hasFile =
    personImage instanceof File &&
    typeof personImage.size === "number" &&
    personImage.size > 0;

  if (!hasFile && !cachedPersonImageId) {
    return jsonResponse(
      {
        error: "missing_person_image",
        message:
          "Provide either a personImage File (first-time upload) or a previously cached personImageId.",
      },
      400,
    );
  }

  // --- Genlook client -------------------------------------------------------
  let client: Genlook;
  try {
    client = new Genlook({ apiKey });
  } catch (err) {
    return jsonResponse(
      {
        error: "client_init_failed",
        message: err instanceof Error ? err.message : String(err),
      },
      500,
    );
  }

  // --- Step 1: resolve personImageId (upload once, reuse otherwise) ---------
  let personImageId: string | null = cachedPersonImageId;
  let uploadedNow = false;

  if (!personImageId && hasFile) {
    try {
      // @genlook/api expects raw binary + an explicit mimeType; passing the
      // File directly is what triggered the upstream 502 in earlier builds.
      const file = personImage as File;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mimeType = file.type || "image/jpeg";
      const uploaded = await client.images.upload(bytes, { mimeType });
      const id =
        (uploaded as { id?: string })?.id ??
        (uploaded as { imageId?: string })?.imageId ??
        (uploaded as { data?: { id?: string } })?.data?.id ??
        null;
      if (!id) {
        throw new Error(
          `Genlook images.upload returned no id (payload: ${safeStringify(uploaded)})`,
        );
      }
      personImageId = id;
      uploadedNow = true;
    } catch (err) {
      return jsonResponse(
        {
          error: "person_upload_failed",
          message: describeError(err),
          name: err instanceof Error ? err.name : null,
          stack: err instanceof Error ? err.stack ?? null : null,
          cause: err instanceof Error && err.cause ? describeError(err.cause) : null,
        },
        502,
      );
    }
  }

  if (!personImageId) {
    return jsonResponse(
      {
        error: "missing_person_image",
        message: "Could not resolve a personImageId.",
      },
      400,
    );
  }

  // --- Step 2: synchronous try-on render ------------------------------------
  try {
    // Genlook's exact nested payload shape. Flattening externalId / title /
    // imageUrl onto the top level (older draft) is what caused the 502.
    const tryOnResult = await client.tryOn.createSync({
      products: [
        {
          externalId,
          title,
          images: [
            {
              source: {
                url: imageUrl,
              },
            },
          ],
        },
      ],
      person: {
        image: {
          source: {
            id: personImageId,
          },
        },
      },
    } as never);

    // Normalise the render URL out of whichever shape Genlook returns.
    // NOTE: client.tryOn.createSync returns the rendered URL under
    // `resultImageUrl` (not `imageUrl`), so that key is checked first.
    const firstProduct =
      (tryOnResult as { products?: Array<Record<string, unknown>> })?.products?.[0] ?? null;
    const resultImageUrl =
      (tryOnResult as { resultImageUrl?: string })?.resultImageUrl ??
      (firstProduct as { resultImageUrl?: string } | null)?.resultImageUrl ??
      (tryOnResult as { imageUrl?: string })?.imageUrl ??
      (firstProduct as { imageUrl?: string } | null)?.imageUrl ??
      ((firstProduct as { result?: { imageUrl?: string } } | null)?.result?.imageUrl) ??
      (tryOnResult as { result?: { imageUrl?: string } })?.result?.imageUrl ??
      (tryOnResult as { data?: { imageUrl?: string } })?.data?.imageUrl ??
      (tryOnResult as { output?: string })?.output ??
      null;

    return jsonResponse({
      ok: true,
      personImageId,
      uploadedNow, // true if the shopper's photo was just ingested (costs a credit)
      product: { externalId, title, imageUrl, size, color },
      result: resultImageUrl
        ? { imageUrl: resultImageUrl, raw: tryOnResult }
        : { imageUrl: null, raw: tryOnResult },
    });
  } catch (err) {
    // Return the full error surface so the storefront UI can display it —
    // Genlook's 502 body typically contains the real reason (invalid URL,
    // unpaid plan, unsupported mime, etc.).
    return jsonResponse(
      {
        error: "tryon_failed",
        message: describeError(err),
        name: err instanceof Error ? err.name : null,
        stack: err instanceof Error ? err.stack ?? null : null,
        cause: err instanceof Error && err.cause ? describeError(err.cause) : null,
        payload: safeStringify({
          personImageId,
          externalId,
          title,
          imageUrl,
        }),
      },
      502,
    );
  }
});

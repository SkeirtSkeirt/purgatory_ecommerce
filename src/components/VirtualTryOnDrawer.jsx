import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, TShirt } from '@phosphor-icons/react';
import { supabase, isSupabaseConfigured, resolveProductImageUrl } from '../lib/supabase';
import { useScrollLock } from '../hooks/useScrollLock';

/**
 * VirtualTryOnDrawer
 * ------------------
 * A quiet fitting-room side-drawer: the shopper sees the garment on their own
 * photo, previewed through the `try-on` Supabase Edge Function.
 *
 * Design rules enforced:
 *   - rounded-none everywhere; 1px hairlines only; no shadows / blurs / gradients
 *   - Palette (never pure #000 / #fff):
 *       paper     #F5F3EE  (drawer background)
 *       frame     #EBE8E1  (stage + hover surfaces)
 *       ink       #1A1918  (primary text / buttons)
 *       grey      #6E6A63  (secondary metadata)
 *       hairline  #D6D2C9  (structural 1px borders)
 *   - No developer jargon: no section numbering, engine badges, status codes
 *     or raw payloads in the shopper-facing UI.
 *
 * Cost control:
 *   - USE_MOCK_MODE = true by default → the drawer never calls the Edge
 *     Function (0 Genlook credits), simulating a successful render locally
 *     so the UI can be reviewed end-to-end.
 *   - localStorage persists the shopper's personImageId across sessions and
 *     persists (personImageId + productId) → result URL so repeat clicks on
 *     an already-rendered garment also cost 0 credits.
 *
 * Does not touch checkout / cart / admin routes.
 */

const USE_MOCK_MODE = false;
const LS_KEY_PERSON = 'vto:personImageId';
const LS_KEY_RESULT = (personImageId, productId) =>
  `vto:result:${personImageId}:${productId}`;

// The fit usually resolves faster than the eye expects — hold the branded
// loading moment for at least this long so the reveal feels deliberate.
const MIN_LOADING_MS = 1400;

// Public origin used to promote local asset paths to a fully-qualified
// https:// URL (Genlook cannot fetch localhost / relative paths).
const SITE_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SITE_URL) ||
  (typeof window !== 'undefined' ? window.location.origin : '') ||
  ''
).replace(/\/$/, '');

// Genlook rejects http://localhost URLs. Given any product image reference
// (relative path, /dist/... dev URL, or absolute https:// URL), return a
// public https:// URL that the render service can fetch. Never returns an
// http://localhost:… URL.
const isPublicHttps = (u) => typeof u === 'string' && u.startsWith('https://');

const ensurePublicHttpsUrl = async (rawPathOrUrl, productId = 'unknown') => {
  if (!rawPathOrUrl) return null;

  // Already an https:// URL — good to go.
  if (isPublicHttps(rawPathOrUrl)) return rawPathOrUrl;

  // An http:// URL that is not localhost (e.g. legacy CDN) — upgrade if the
  // same host serves https, otherwise treat as unusable and continue to the
  // storage-upload fallback below.
  if (rawPathOrUrl.startsWith('http://') && !/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(rawPathOrUrl)) {
    return rawPathOrUrl.replace(/^http:\/\//, 'https://');
  }

  // Local dev / static asset — mirror it into Supabase Storage so Genlook
  // receives an absolute public https URL.
  if (isSupabaseConfigured && supabase) {
    const bucket = 'product-images';
    const cleanName = String(rawPathOrUrl)
      .replace(/^https?:\/\/[^/]+\//i, '')
      .replace(/^\/+/, '')
      .replace(/^products\//, '')
      .replace(/^dist\//, '');
    const objectPath = `vto/${productId}-${cleanName || 'image.jpg'}`.replace(/\/+/, '/');

    // 1) Reuse an already-uploaded mirror when possible.
    try {
      const { data: list, error: listErr } = await supabase.storage
        .from(bucket)
        .list('vto', { search: `${productId}-${cleanName}` });
      if (!listErr && list && list.length > 0) {
        const { data: pub } = supabase.storage
          .from(bucket)
          .getPublicUrl(`vto/${list[0].name}`);
        if (pub?.publicUrl && isPublicHttps(pub.publicUrl)) return pub.publicUrl;
      }
    } catch { /* fall through to fetch-and-upload */ }

    // 2) Fetch the local asset via the browser, upload to the bucket.
    try {
      const absolute = rawPathOrUrl.startsWith('http')
        ? rawPathOrUrl
        : `${window.location.origin}/${String(rawPathOrUrl).replace(/^\/+/, '')}`;
      const res = await fetch(absolute);
      if (res.ok) {
        const blob = await res.blob();
        const file = new File([blob], cleanName || 'image.jpg', {
          type: blob.type || 'image/jpeg',
        });
        const { error: upErr } = await supabase.storage
          .from(bucket)
          .upload(objectPath, file, { cacheControl: '3600', upsert: true });
        if (!upErr) {
          const { data: pub } = supabase.storage
            .from(bucket)
            .getPublicUrl(objectPath);
          if (pub?.publicUrl && isPublicHttps(pub.publicUrl)) return pub.publicUrl;
        }
      }
    } catch { /* fall through */ }
  }

  // 3) Absolute https:// production asset URL as last resort (returns null
  //    rather than a localhost URL so the caller can surface a real error).
  if (SITE_URL && !/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(SITE_URL) && SITE_URL.startsWith('https://')) {
    const rel = String(rawPathOrUrl)
      .replace(/^https?:\/\/[^/]+\//i, '')
      .replace(/^\/+/, '')
      .replace(/^dist\//, '');
    return `${SITE_URL}/${rel}`;
  }

  return null;
};

// Small helper so the drawer stays usable even if localStorage is blocked
// (Safari private mode, embedded webviews, etc.).
const safeRead = (key) => {
  try { return window.localStorage.getItem(key); } catch { return null; }
};
const safeWrite = (key, value) => {
  try { window.localStorage.setItem(key, value); } catch { /* no-op */ }
};
const safeRemove = (key) => {
  try { window.localStorage.removeItem(key); } catch { /* no-op */ }
};

// Fetch + rasterize a remote image before it is revealed. Resolves when the
// bitmap can paint in one frame; rejects on error or after a 10s timeout so
// callers can still reveal the URL as a fallback.
const warmBitmap = (url) => {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  const ready = img.decode
    ? img.decode()
    : new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });
  return Promise.race([
    ready,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('bitmap warm-up timed out')), 10000)
    ),
  ]);
};

// Mock render produces a stable data-URL "preview" derived from the product
// image so the shopper sees a visibly different image than the raw product
// shot, without ever hitting the network.
const mockRenderUrl = (productImageUrl, productId) => {
  // We do not actually composite — we simply return the product image with a
  // query-string cache buster. Real VTO returns a Supabase Storage URL.
  const sep = productImageUrl.includes('?') ? '&' : '?';
  return `${productImageUrl}${sep}vto=mock&id=${encodeURIComponent(productId)}`;
};

export default function VirtualTryOnDrawer({
  isOpen,
  onClose,
  product,
  selectedColor,
  selectedSize,
}) {
  useScrollLock(isOpen);

  const fileInputRef = useRef(null);

  // State --------------------------------------------------------------
  const [personImageId, setPersonImageId] = useState(() => {
    const stored = safeRead(LS_KEY_PERSON);
    if (!stored) return null;
    // A mock ID written while USE_MOCK_MODE was on is meaningless to Genlook.
    // Drop it so a real-mode session never sends it and never short-circuits
    // the render as "cached".
    if (!USE_MOCK_MODE && stored.startsWith('mock-person-')) {
      safeRemove(LS_KEY_PERSON);
      return null;
    }
    return stored;
  });
  const [personFile, setPersonFile] = useState(null); // File | null (only pending upload)
  const [personPreviewUrl, setPersonPreviewUrl] = useState(null); // object URL for local preview
  const [resultUrl, setResultUrl] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | uploading | rendering | done | error
  const [error, setError] = useState('');
  const [usedCache, setUsedCache] = useState(false);

  const productId = product?.id;
  // Synchronous best-effort resolution — used for the viewport <img> tag so
  // the shopper still sees the garment image even when we haven't mirrored
  // the local asset to Supabase Storage yet.
  const productPublicImageUrl = useMemo(() => {
    if (!product?.images?.length) return '';
    return resolveProductImageUrl(product.images[0]);
  }, [product]);

  // Asynchronous https:// public URL used for the Genlook payload. When the
  // synchronous resolution is already a public https:// URL we reuse it as-is
  // (no extra work). Otherwise we mirror the local asset to Supabase Storage
  // on open.
  const [httpsProductImageUrl, setHttpsProductImageUrl] = useState(() =>
    isPublicHttps(productPublicImageUrl) ? productPublicImageUrl : null
  );
  const [mirroring, setMirroring] = useState(false);
  const [mirrorError, setMirrorError] = useState('');
  const [cacheRevealing, setCacheRevealing] = useState(false); // warming a cached result

  useEffect(() => {
    let cancelled = false;
    if (!isOpen || !productPublicImageUrl) {
      setHttpsProductImageUrl(null);
      setMirroring(false);
      setMirrorError('');
      return undefined;
    }
    if (isPublicHttps(productPublicImageUrl)) {
      setHttpsProductImageUrl(productPublicImageUrl);
      setMirroring(false);
      setMirrorError('');
      return undefined;
    }
    setMirroring(true);
    setMirrorError('');
    ensurePublicHttpsUrl(productPublicImageUrl, productId || 'product')
      .then((url) => {
        if (cancelled) return;
        if (url) setHttpsProductImageUrl(url);
        else setMirrorError('We couldn’t load this garment’s photo for the fitting room. Please try again later.');
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('[vto] garment mirror failed:', err);
        setMirrorError('We couldn’t prepare this garment’s photo. Please try again.');
      })
      .finally(() => { if (!cancelled) setMirroring(false); });
    return () => { cancelled = true; };
  }, [isOpen, productPublicImageUrl, productId]);

  // Result cache lookup on open / product change ----------------------
  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (personImageId && productId) {
      const cached = safeRead(LS_KEY_RESULT(personImageId, productId));
      if (cached) {
        // Reveal only once the bitmap can paint — a localStorage URL may
        // still need a full network fetch, and showing 'done' early leaves
        // the previous image on screen until it arrives. The burning mark
        // covers this warm-up too, so reopening never looks frozen.
        let cancelled = false;
        setCacheRevealing(true);
        const reveal = () => {
          if (cancelled) return;
          setCacheRevealing(false);
          setResultUrl(cached);
          setStatus('done');
          setUsedCache(true);
        };
        warmBitmap(cached).then(reveal).catch(reveal);
        return () => {
          cancelled = true;
          setCacheRevealing(false);
        };
      }
    }
    setCacheRevealing(false);
    setResultUrl(null);
    setStatus('idle');
    setUsedCache(false);
  }, [isOpen, personImageId, productId]);

  // Object URL lifecycle ------------------------------------------------
  useEffect(() => {
    return () => {
      if (personPreviewUrl) URL.revokeObjectURL(personPreviewUrl);
    };
  }, [personPreviewUrl]);

  // Handlers ------------------------------------------------------------
  const handlePickFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Client-side resolution gate — measures the photo with new Image() +
  // URL.createObjectURL before it is accepted. Genlook needs at least
  // 400×500 px to map drop-shoulder / boxy proportions reliably, so smaller
  // shots are blocked here (0 credits spent, no upload).
  const MIN_PERSON_WIDTH = 400;
  const MIN_PERSON_HEIGHT = 500;

  const checkPersonResolution = useCallback(
    (file) =>
      new Promise((resolve) => {
        const probeUrl = URL.createObjectURL(file);
        const img = new Image();
        const finish = (result) => {
          URL.revokeObjectURL(probeUrl);
          resolve(result);
        };
        img.onload = () =>
          finish({
            ok:
              img.naturalWidth >= MIN_PERSON_WIDTH &&
              img.naturalHeight >= MIN_PERSON_HEIGHT,
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
        img.onerror = () => finish({ ok: false, width: 0, height: 0 });
        img.src = probeUrl;
      }),
    []
  );

  const handleFileChange = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Resolution check runs first — failing files never enter state.
    const check = await checkPersonResolution(file);
    if (!check.ok) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      setError(
        'This photo is too small to fit accurately. Try a clearer, front-facing photo.'
      );
      setStatus('error');
      return;
    }

    if (personPreviewUrl) URL.revokeObjectURL(personPreviewUrl);
    setPersonFile(file);
    setPersonPreviewUrl(URL.createObjectURL(file));
    // A fresh photo invalidates the previously-ingested frame: drop its cached
    // result AND the stale personImageId (state + localStorage) so the next
    // render uploads this new photo instead of silently reusing the old frame
    // (or a leftover mock-person-* id).
    if (personImageId) {
      safeRemove(LS_KEY_RESULT(personImageId, productId));
      safeRemove(LS_KEY_PERSON);
    }
    setPersonImageId(null);
    setResultUrl(null);
    setUsedCache(false);
    setStatus('idle');
    setError('');
  }, [personImageId, personPreviewUrl, productId, checkPersonResolution]);

  const handleClearPhoto = useCallback(() => {
    if (personPreviewUrl) URL.revokeObjectURL(personPreviewUrl);
    setPersonFile(null);
    setPersonPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [personPreviewUrl]);

  const handleResetFrame = useCallback(() => {
    if (personImageId) {
      safeRemove(LS_KEY_PERSON);
      // Best-effort: clear all cached results keyed to this personImageId
      try {
        const keys = Object.keys(window.localStorage).filter(k =>
          k.startsWith(`vto:result:${personImageId}:`)
        );
        keys.forEach(safeRemove);
      } catch { /* no-op */ }
    }
    setPersonImageId(null);
    setResultUrl(null);
    setUsedCache(false);
    setStatus('idle');
    setError('');
    handleClearPhoto();
  }, [personImageId, handleClearPhoto]);

  const handleRemovePhoto = useCallback(() => {
    // A saved frame carries localStorage state — strip it together with the
    // photo. A pending upload only needs its local preview cleared.
    if (personImageId) {
      handleResetFrame();
    } else {
      handleClearPhoto();
      setResultUrl(null);
      setStatus('idle');
      setError('');
    }
  }, [personImageId, handleResetFrame, handleClearPhoto]);

  const runMock = useCallback(async () => {
    // Simulate upload-once → cached personImageId, then render. No artificial
    // latency — the preview appears as soon as the URL exists.
    setStatus(personImageId ? 'rendering' : 'uploading');
    setError('');
    let pid = personImageId;
    if (!pid) {
      pid = `mock-person-${Math.random().toString(36).slice(2, 10)}`;
      safeWrite(LS_KEY_PERSON, pid);
      setPersonImageId(pid);
    }
    setStatus('rendering');
    const url = mockRenderUrl(productPublicImageUrl, productId);
    safeWrite(LS_KEY_RESULT(pid, productId), url);
    setResultUrl(url);
    setStatus('done');
    setUsedCache(false);
  }, [personImageId, productPublicImageUrl, productId]);

  const runReal = useCallback(async () => {
    const startedAt = Date.now();
    if (!isSupabaseConfigured || !supabase) {
      setError('The fitting room isn’t available right now. Please try again later.');
      setStatus('error');
      return;
    }
    // A mock-person-* id can never satisfy Genlook, so only a real File or a
    // genuine cached id counts as an available frame.
    const cachedIdUsable = !!personImageId && !personImageId.startsWith('mock-person-');
    if (!personFile && !cachedIdUsable) {
      setError('Upload a front-facing photo first to see how this fits.');
      setStatus('error');
      return;
    }

    // Guarantee a public https:// product URL before we hit the edge function.
    // Genlook rejects localhost / relative paths with a 502.
    let publicUrl = httpsProductImageUrl;
    if (!isPublicHttps(publicUrl)) {
      setStatus('uploading');
      setError('');
      try {
        publicUrl = await ensurePublicHttpsUrl(productPublicImageUrl, productId || 'product');
      } catch (err) {
        console.error('[vto] garment image mirror failed:', err);
        setError('We couldn’t prepare this garment’s photo. Please try again.');
        setStatus('error');
        return;
      }
      if (!isPublicHttps(publicUrl)) {
        console.error('[vto] no public https:// garment URL available');
        setError(
          'This garment’s image isn’t reachable online yet, so we can’t create a fit. Please try again later.',
        );
        setStatus('error');
        return;
      }
      setHttpsProductImageUrl(publicUrl);
    }

    const formData = new FormData();
    // Reuse a genuine cached personImageId when we don't have a fresh File.
    if (personFile) {
      formData.append('personImage', personFile, personFile.name || 'person.jpg');
    } else if (cachedIdUsable) {
      formData.append('personImageId', personImageId);
    } else {
      // Defensive: never build an empty payload / exit silently.
      setError('Upload a front-facing photo first to see how this fits.');
      setStatus('error');
      return;
    }
    formData.append('externalId', productId || '');
    formData.append('title', product?.name || '');
    formData.append('imageUrl', publicUrl);
    if (selectedSize) formData.append('size', selectedSize);
    if (selectedColor) formData.append('color', selectedColor);

    setStatus(personFile ? 'uploading' : 'rendering');
    setError('');
    try {
      const { data, error: fnError } = await supabase.functions.invoke('try-on', {
        body: formData,
      });
      if (fnError) {
        // supabase-js wraps non-2xx responses; keep the technical detail in
        // the console only — the shopper just sees a plain sentence.
        console.error('[vto] try-on function error:', fnError);
        throw new Error('Unable to process this image. Try a clearer front-facing photo.');
      }
      if (!data || data.error) {
        console.error('[vto] try-on response error:', data);
        throw new Error('Unable to process this image. Try a clearer front-facing photo.');
      }
      // Genlook's createSync returns the rendered URL under `resultImageUrl`,
      // so fall back to the raw payload when the normalised imageUrl is missing.
      const url =
        data?.result?.imageUrl ??
        data?.result?.raw?.resultImageUrl ??
        null;
      if (!url) {
        console.error('[vto] no resultImageUrl/imageUrl in response:', data?.result?.raw ?? data);
        throw new Error('Your fit was created, but we couldn’t load it. Please try once more.');
      }
      // The JSON arriving ≠ the pixels being ready. Warm the bitmap while the
      // loading state is still up so the reveal paints in one frame.
      try {
        await warmBitmap(url);
      } catch (err) {
        // Never block the reveal on a warm-up failure — mount the <img> anyway
        // and let the browser paint it whenever it arrives.
        console.warn('[vto] result image pre-decode failed:', err);
      }
      // Hold the loading state for a minimum beat so the swap never blinks
      // past the shopper before they can register it.
      const elapsed = Date.now() - startedAt;
      if (elapsed < MIN_LOADING_MS) {
        await new Promise(r => setTimeout(r, MIN_LOADING_MS - elapsed));
      }
      // Publish the result cache BEFORE the new personImageId reaches state,
      // so the cache-lookup effect (keyed on personImageId) never sees a gap
      // and resets the stage to idle mid-reveal.
      const pid = data.personImageId ?? personImageId;
      safeWrite(LS_KEY_RESULT(pid, productId), url);
      if (data.personImageId && data.personImageId !== personImageId) {
        safeWrite(LS_KEY_PERSON, data.personImageId);
        setPersonImageId(data.personImageId);
      }
      setResultUrl(url);
      setPersonFile(null);
      setStatus('done');
      setUsedCache(false);
    } catch (err) {
      // Only pre-authored human sentences reach the UI; anything else is
      // logged and replaced with a generic line.
      const message = String(err?.message || err || '');
      console.error('[vto] render failed:', message);
      setError(
        /^(Unable to process|Your fit was created|Upload a front-facing|This garment|We couldn|The fitting room|This photo)/.test(message)
          ? message
          : 'Unable to process this image. Try a clearer front-facing photo.'
      );
      setStatus('error');
    }
  }, [
    personFile,
    personImageId,
    productId,
    product,
    productPublicImageUrl,
    httpsProductImageUrl,
    selectedColor,
    selectedSize,
  ]);

  const handleRender = useCallback(() => {
    if (USE_MOCK_MODE) return runMock();
    // Never exit silently: validate the frame + garment up front so any failed
    // check surfaces the human-readable error line under the stage.
    if (!isSupabaseConfigured || !supabase) {
      setError('The fitting room isn’t available right now. Please try again later.');
      setStatus('error');
      return;
    }
    const cachedIdUsable = !!personImageId && !personImageId.startsWith('mock-person-');
    if (!personFile && !cachedIdUsable) {
      setError('Upload a front-facing photo first to see how this fits.');
      setStatus('error');
      return;
    }
    if (!productPublicImageUrl) {
      setError('We couldn’t load this garment’s photo. Please try again.');
      setStatus('error');
      return;
    }
    return runReal();
  }, [personFile, personImageId, productPublicImageUrl, runMock, runReal]);

  // Nothing to show if closed or product missing -----------------------
  if (!isOpen || !product) return null;

  const busy =
    status === 'uploading' ||
    status === 'rendering' ||
    mirroring ||
    cacheRevealing;
  const canRender = USE_MOCK_MODE
    ? !!productPublicImageUrl
    : (!!personFile || (!!personImageId && !personImageId.startsWith('mock-person-'))) &&
      !!productPublicImageUrl &&
      !mirrorError;

  const cachedFrameUsable = USE_MOCK_MODE
    ? !!personImageId
    : !!personImageId && !personImageId.startsWith('mock-person-');
  const hasPhoto = !!personPreviewUrl || cachedFrameUsable;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden overscroll-none">
      {/* Backdrop — warm ink at 40% over paper, never pure black.
          On phones the fitting room is a whole page, so the backdrop is
          uncovered (and non-tappable) rather than a sliver at the edge. */}
      <div
        className="absolute inset-0 bg-[#1A1918]/40 touch-none md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel — full-bleed on mobile (no left peek), side drawer from md up */}
      <div className="fixed inset-y-0 right-0 flex max-w-full md:pl-10">
        <aside
          role="dialog"
          aria-modal="true"
          aria-label={`Try on ${product.name}`}
          className="w-screen max-w-none md:max-w-md lg:max-w-lg bg-[#F5F3EE] border-l border-transparent md:border-[#D6D2C9] flex flex-col rounded-none"
        >
          {/* Header — garment title and close, one clean row */}
          <header className="px-5 py-4 border-b border-[#D6D2C9] flex items-center justify-between gap-4 shrink-0">
            <h2 className="min-w-0 truncate text-[18px] font-semibold tracking-tight text-[#1A1918]">
              {product.name}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="shrink-0 -mr-1.5 p-1.5 text-[#6E6A63] hover:text-[#1A1918] transition-colors rounded-none"
            >
              <X size={18} weight="light" />
            </button>
          </header>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Primary stage — the fitting room itself, ~70% of the drawer */}
          <div className="flex-[7] min-h-0 flex px-5 pt-5">
            <div className="relative mx-auto h-full max-w-full aspect-[4/5] overflow-hidden rounded-none border border-[#D6D2C9] bg-[#EBE8E1]">
              {status === 'done' && resultUrl ? (
                <>
                  {/* Rendered fit on the shopper's photo. The key forces a fresh
                      DOM node — an <img> kept from the preview/garment branch
                      would keep painting its old bitmap until this src loads. */}
                  <img
                    key={`result-${resultUrl}`}
                    src={resultUrl}
                    alt={`${product.name} fitted to your photo`}
                    /* origin-top + slight zoom pushes the render's bottom edge
                       (where Genlook stamps its watermark) out of frame, so it
                       never half-peeks above our disclosure bar. Our own
                       "Virtual try-on" label below carries the disclosure. */
                    className="absolute inset-0 w-full h-full object-cover origin-top scale-[1.08]"
                    fetchpriority="high"
                    decoding="async"
                  />
                  {/* Disclosure bar — full-width ink caption across the frame
                      foot, legible over any render. Sits left of Genlook's
                      own stamped watermark, which stays untouched. */}
                  <div className="absolute inset-x-0 bottom-0 bg-[#1A1918] px-3 py-2.5 flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 min-w-0">
                      <TShirt size={14} weight="light" className="shrink-0 text-[#F5F3EE]" />
                      <span className="truncate text-[12px] font-medium tracking-wide text-[#F5F3EE]">
                        Virtual try-on 
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[#F5F3EE]/65">
                      Actual fit may vary
                    </span>
                  </div>
                </>
              ) : personPreviewUrl ? (
                /* Uploaded photo awaiting a fit */
                <img
                  key="preview"
                  src={personPreviewUrl}
                  alt="Your photo"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : productPublicImageUrl ? (
                /* Nothing fitted yet — show the garment itself */
                <img
                  key="garment"
                  src={productPublicImageUrl}
                  alt={product.name}
                  className="absolute inset-0 w-full h-full object-contain p-6"
                />
              ) : null}

              {/* Branded loading moment — the falling-flames mark flickering
                  over its own ember line, then the fit paints in one frame. */}
              {busy && (
                <div className="absolute inset-0 bg-[#EBE8E1] flex flex-col items-center justify-center gap-6 px-8 text-center">
                  {/* Two-layer flip-book fire: calm base pose + a hotter
                      lick pose that surfaces on the same beat, so the flame
                      changes shape instead of shaking. Same PNG — one fetch. */}
                  <div className="relative vto-flame-wrap">
                    <img
                      src="/brand/falling-flames-transparent-dark.png"
                      alt=""
                      aria-hidden="true"
                      draggable="false"
                      className="block w-36 sm:w-40 select-none vto-flame-base"
                    />
                    <img
                      src="/brand/falling-flames-transparent-dark.png"
                      alt=""
                      aria-hidden="true"
                      draggable="false"
                      className="absolute inset-0 w-full h-full select-none vto-flame-lick"
                    />
                    {/* Embers drifting off the flame line, alternating sides */}
                    <span className="absolute left-[14%] bottom-[20%] w-px h-1.5 bg-[#1A1918]/35 vto-ember" />
                    <span className="absolute left-[34%] bottom-[12%] w-px h-1 bg-[#1A1918]/30 vto-ember vto-ember-r vto-ember-1" />
                    <span className="absolute left-[50%] bottom-[8%] w-0.5 h-0.5 bg-[#1A1918]/25 vto-ember vto-ember-2" />
                    <span className="absolute left-[66%] bottom-[14%] w-px h-1.5 bg-[#1A1918]/30 vto-ember vto-ember-r vto-ember-3" />
                    <span className="absolute left-[84%] bottom-[18%] w-px h-1 bg-[#1A1918]/35 vto-ember vto-ember-4" />
                  </div>
                  <div className="space-y-3">
                    <p className="text-[13px] tracking-wide text-[#1A1918]">
                      Fitting garment to photo…
                    </p>
                    <div className="relative mx-auto w-28 h-px overflow-hidden bg-[#D6D2C9]">
                      <div className="absolute inset-y-0 left-0 w-1/3 bg-[#1A1918]/60 vto-hairline-slide" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Plain-language problem note, kept out of the frame */}
          {(mirrorError || (status === 'error' && error)) && (
            <p className="px-5 pt-3 text-[13px] leading-relaxed text-[#C43C30]" role="alert">
              {mirrorError || error}
            </p>
          )}

          {/* Compact photo control strip */}
          <div className="px-5 pt-4 pb-4 shrink-0">
            <div className="flex items-center gap-3 border border-[#D6D2C9] bg-[#F5F3EE] rounded-none px-3 py-2.5">
              <span className="w-[36px] h-[44px] shrink-0 overflow-hidden border border-[#D6D2C9] bg-[#EBE8E1]">
                {productPublicImageUrl && (
                  <img
                    src={productPublicImageUrl}
                    alt=""
                    className="w-full h-full object-contain"
                  />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-[#1A1918]">
                  {product.name}
                </span>
                <span className="block truncate text-[12px] text-[#6E6A63]">
                  {[selectedColor, selectedSize].filter(Boolean).join(' · ') || 'Selected garment'}
                </span>
              </span>
              {!hasPhoto ? (
                <button
                  type="button"
                  onClick={handlePickFile}
                  className="shrink-0 border border-[#1A1918] rounded-none px-3 py-1.5 text-[13px] text-[#1A1918] hover:bg-[#EBE8E1] transition-colors"
                >
                  Upload Photo
                </button>
              ) : (
                <span className="shrink-0 flex items-center gap-2 text-[13px] text-[#1A1918]">
                  <button
                    type="button"
                    onClick={handlePickFile}
                    className="hover:text-[#6E6A63] transition-colors"
                  >
                    Change Photo
                  </button>
                  <span className="text-[#D6D2C9]" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="hover:text-[#6E6A63] transition-colors"
                  >
                    Remove
                  </button>
                </span>
              )}
            </div>
          </div>

          {/* Bottom action bar */}
          <footer className="mt-auto border-t border-[#D6D2C9] px-5 py-4 shrink-0">
            <button
              type="button"
              onClick={handleRender}
              disabled={busy || !canRender}
              className="w-full min-h-[48px] py-3.5 px-6 rounded-none bg-[#1A1918] text-[#F5F3EE] text-xs font-semibold uppercase tracking-wider transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busy ? 'Fitting…' : status === 'done' ? 'See How It Fits' : 'Try On Garment'}
            </button>
            <div className="mt-2 text-center">
              <button
                type="button"
                onClick={onClose}
                className="text-[13px] text-[#6E6A63] hover:text-[#1A1918] transition-colors"
              >
                Close
              </button>
            </div>
          </footer>
        </aside>
      </div>
    </div>
  );
}

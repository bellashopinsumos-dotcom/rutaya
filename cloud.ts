import type { State } from "./model";
const api = "https://xpnfdyfnaromfwkontid.supabase.co/rest/v1/rpc/rutaya_v1";
const apikey = "sb_publishable_rDPaAHVm_DuCL7FBvQZ12Q_B24XlTcl";
const hex = (u: Uint8Array) =>
  Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const enc = new TextEncoder();
export const hash = async (s: string) =>
  hex(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", enc.encode("rutaya-access:" + s)),
    ),
  );
let keyCache: { secret: string; key: Promise<CryptoKey> } | undefined;
async function key(s: string) {
  if (!/^[0-9a-f]{64}$/.test(s)) throw Error("Código incorrecto.");
  if (keyCache?.secret === s) return keyCache.key;
  const promise = crypto.subtle.importKey(
    "raw",
    Uint8Array.from(s.match(/../g)!, (v) => parseInt(v, 16)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  keyCache = {secret:s,key:promise};
  return promise;
}
// Compress large vault snapshots before encryption (never after). Pairing
// envelopes and small snapshots retain their original representation.
export async function encodeSnapshot(value: any, compress = true) {
  const plain = enc.encode(JSON.stringify(value));
  if (!compress || plain.length < 65536 || typeof CompressionStream === "undefined" || typeof DecompressionStream === "undefined") return plain;
  try {
    const zipped = new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    return zipped.length < plain.length * .95 ? zipped : plain;
  } catch { return plain; }
}
export async function decodeSnapshot(bytes: Uint8Array) {
  // Legacy vaults are UTF-8 JSON; gzip starts with a magic header impossible in JSON.
  const value = bytes[0] === 0x1f && bytes[1] === 0x8b
    ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())
    : bytes;
  return JSON.parse(new TextDecoder().decode(value));
}
async function seal(s: string, value: any, compress = false) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await key(s),
      await encodeSnapshot(value, compress),
    ),
  );
  let out = String.fromCharCode(...iv);
  for (let n = 0; n < bytes.length; n += 16384)
    out += String.fromCharCode(...bytes.subarray(n, n + 16384));
  return btoa(out);
}
async function open(s: string, body: string) {
  const b = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return decodeSnapshot(new Uint8Array(await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b.slice(0, 12) }, await key(s), b.slice(12),
  )));
}
async function rpc(
  action: string,
  s: string,
  expected = 0,
  body?: string,
  extra?: string,
) {
  if (body && body.length > 33554432)
    throw Error(
      "La copia supera el límite de sincronización. Reduce el tamaño de las fotos.",
    );
  const token = await hash(s);
  let r;
  try {
    r = await fetch(api, {
      method: "POST",
      headers: { apikey, "Content-Type": "application/json" },
      body: JSON.stringify({ action, token, expected, body, extra }),
      signal: AbortSignal.timeout(45000),
      cache: "no-store",
    });
  } catch {
    throw Error(
      "Sin conexión con la nube. Recarga y verifica el último cambio antes de repetirlo.",
    );
  }
  const result = await r.json().catch(() => ({}));
  if (!r.ok || !result.revision)
    throw Error(
      result.message === "conflict"
        ? "Otro dispositivo guardó cambios. Cierra el formulario y recarga los datos antes de continuar."
        : result.message === "denied"
          ? "Vínculo inválido, vencido o ya utilizado. Genera un QR nuevo en el equipo vinculado."
          : "No se pudo confirmar la sincronización. Revisa la conexión y recarga.",
    );
  return result;
}
export async function pull(s: string, revision = 0) {
  const r = await rpc("read", s, revision);
  return {
    revision: r.revision,
    state: r.body ? ((await open(s, r.body)) as State) : undefined,
  };
}
export async function push(
  s: string,
  state: State,
  revision: number,
  invitation?: string,
) {
  return rpc(
    invitation ? "start" : "save",
    s,
    revision,
    await seal(s, state, true),
    invitation,
  );
}
export async function pairing(s: string) {
  const p = random();
  await rpc("pair", s, 0, await seal(p, s), await hash(p));
  return location.origin + location.pathname + "?v=7#vincular=" + p;
}
export async function redeem(p: string) {
  const r = await rpc("claim", p);
  return (await open(p, r.body)) as string;
}
export const makeSecret = random;

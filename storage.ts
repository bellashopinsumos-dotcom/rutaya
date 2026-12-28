import type { State } from "./model";
import { astreonQueue, setAstreonAccess } from "./astreon-sync";

type RecordV1 = { state: State; revision: number };
let database: Promise<IDBDatabase> | null = null;
function openDatabase(): Promise<IDBDatabase> {
  if (database) return database;
  database = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(Error("Este navegador no permite guardar los datos locales."));
      return;
    }
    const request = indexedDB.open("mi-negocio-erp-local-v1", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("workspace");
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        database = null;
      };
      resolve(db);
    };
    request.onerror = () =>
      reject(
        request.error || Error("No se pudo acceder al almacenamiento local."),
      );
    request.onblocked = () =>
      reject(Error("Cierra las otras pestañas del ERP y recarga."));
  });
  database.catch(() => {
    database = null;
  });
  return database;
}
export async function readLocal() {
  const db = await openDatabase();
  const result = await new Promise<RecordV1 | undefined>((resolve, reject) => {
    const req = db
      .transaction("workspace", "readonly")
      .objectStore("workspace")
      .get("main");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error || Error("No se pudieron leer los datos"));
  });
  return {
    state: result?.state,
    revision: result?.revision ?? 0,
    user: "Este navegador",
  };
}
async function writeLocal(payload: State, revision: number, backup = false) {
  const db = await openDatabase();
  return new Promise<{ revision: number }>((resolve, reject) => {
    const tx = db.transaction("workspace", "readwrite");
    const table = tx.objectStore("workspace");
    const next = revision + 1;
    let conflict = false;
    const req = table.get("main");
    req.onsuccess = () => {
      if ((req.result?.revision ?? 0) !== revision) {
        conflict = true;
        tx.abort();
        return;
      }
      if (backup && req.result) table.put(req.result, "before-import");
      table.put({ state: payload, revision: next }, "main");
    };
    tx.oncomplete = () => resolve({ revision: next });
    tx.onabort = () =>
      reject(
        Error(
          conflict
            ? "Hay cambios en otra pestaña. Recarga los datos antes de guardar."
            : "No se pudo guardar. Revisa el espacio disponible en el navegador.",
        ),
      );
    tx.onerror = () => reject(tx.error || Error("Error al guardar los datos"));
  });
}
export async function uploadPhoto(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8388608
  )
    throw Error("Usa JPG, PNG o WebP de hasta 8 MB.");
  return new Promise<{ url: string }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ url: String(reader.result) });
    reader.onerror = () => reject(Error("No se pudo leer la fotografía."));
    reader.readAsDataURL(file);
  });
}
export async function previousCopy() {
  const db = await openDatabase();
  return new Promise<State | undefined>((resolve, reject) => {
    const req = db
      .transaction("workspace", "readonly")
      .objectStore("workspace")
      .get("before-import");
    req.onsuccess = () => resolve(req.result?.state);
    req.onerror = () => reject(req.error);
  });
}

import { makeSecret, pairing, pull, push, redeem, hash } from "./cloud";
let active = "";
export function linked() {
  return !!active;
}
async function binding() {
  const db = await openDatabase();
  return new Promise<string>((resolve, reject) => {
    const r = db
      .transaction("workspace", "readonly")
      .objectStore("workspace")
      .get("rutaya-cloud");
    r.onsuccess = () => resolve(r.result || "");
    r.onerror = () => reject(r.error);
  });
}
async function bind(s: string, rev: number) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("workspace", "readwrite");
    const t = tx.objectStore("workspace");
    const old = t.get("rutaya-cloud"),
      current = t.get("main");
    current.onsuccess = () => {
      if (
        (old.result && old.result !== s) ||
        (current.result?.revision ?? 0) !== rev
      ) {
        tx.abort();
        return;
      }
      t.put(s, "rutaya-cloud");
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(Error("Cambió el contenido local. Recarga antes de vincular."));
  });
  active = s;
}
export async function connect(mode: string, code: string, revision: number) {
  if (await binding())
    throw Error("Este navegador ya está vinculado. Recarga los datos.");
  const local = await readLocal();
  if (local.revision !== revision)
    throw Error("Recarga el navegador antes de continuar.");
  if (mode === "activar") {
    if (!local.state || !local.revision)
      throw Error(
        "Abre este enlace en el computador y navegador donde están las facturas.",
      );
    const s = localStorage.getItem("rutaya-init") || makeSecret();
    localStorage.setItem("rutaya-init", s);
    try {
      await push(s, local.state, 0, code);
    } catch (e) {
      const existing = await pull(s).catch(() => null);
      if (!existing?.state) throw e;
    }
    await bind(s, revision);
    localStorage.removeItem("rutaya-init");
  } else {
    const s = await redeem(code);
    if (!(await pull(s)).state)
      throw Error("No se encontró la copia del negocio.");
    await bind(s, revision);
  }
}
export async function createQR() {
  return pairing(active);
}
export async function read() {
  active = await binding();
  setAstreonAccess(active ? await hash(active) : "");
  if (!active) { const result=await readLocal(); astreonQueue(result.state,result.revision); return result; }
  const result = await pull(active);
  if (!result.state)
    throw Error("La nube no devolvió datos. Vuelve a intentar.");
  astreonQueue(result.state,result.revision);
  return { ...result, user: "Nube privada" };
}
export async function changes(revision: number) {
  if (!active) return;
  const r = await pull(active, revision);
  if(r.state) astreonQueue(r.state,r.revision);
  return r.state ? r : undefined;
}
export async function write(payload: State, revision: number, backup = false) {
  const s = await binding();
  if (s !== active)
    throw Error("Se cambió el dispositivo vinculado. Recarga la página.");
  if (s&&backup)
    throw Error("La importación manual está bloqueada para proteger la nube.");
  const result=s?await push(s,payload,revision):await writeLocal(payload,revision,backup);
  astreonQueue(payload,result.revision);
  return result;
}

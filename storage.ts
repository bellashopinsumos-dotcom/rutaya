import type { State } from "./model";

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
export async function read() {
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
export async function write(payload: State, revision: number, backup = false) {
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

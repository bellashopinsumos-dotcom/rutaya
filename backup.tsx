import React, { useState } from "react";
import { State, empty, today } from "./model";
import { write, previousCopy } from "./storage";
import { Download, Upload, Smartphone } from "lucide-react";

export function checked(s: any): State {
  const invalid = () => {
    throw Error(
      "Archivo incompatible o incompleto. Elige el respaldo JSON original de Mi Negocio ERP.",
    );
  };
  if (
    !s ||
    !s.settings ||
    typeof s.settings.name !== "string" ||
    !Array.isArray(s.audit) ||
    s.audit.some(
      (a: any) => typeof a?.event !== "string" || typeof a.date !== "string",
    )
  )
    invalid();
  const shape = (r: any, text: string[], nums: string[]) =>
    r &&
    text.every((k) => typeof r[k] === "string") &&
    nums.every((k) => Number.isFinite(r[k]));
  const collection = (arr: any, text: string[], nums: string[]) => {
    if (
      !Array.isArray(arr) ||
      arr.some((x) => !shape(x, ["id", ...text], nums) || !x.id) ||
      new Set(arr.map((x) => x.id)).size !== arr.length
    )
      invalid();
  };
  collection(
    s.products,
    ["name", "sku", "brand", "barcode", "size", "category", "photo"],
    ["stock", "cost", "price", "reserved", "testers", "damaged", "minStock"],
  );
  collection(s.contacts, ["name", "type", "phone"], []);
  collection(
    s.transactions,
    ["type", "method", "category", "description", "date"],
    ["amount"],
  );
  collection(s.movements, ["productId", "kind", "date"], ["qty"]);
  collection(s.purchases, ["number", "date", "status"], []);
  collection(
    s.sales,
    ["number", "date", "status", "method", "type"],
    ["total", "cost"],
  );
  if (s.payments !== undefined)
    collection(s.payments, ["date", "method", "source"], ["amount"]);
  for (const p of s.purchases) {
    if (
      !Array.isArray(p.lines) ||
      !p.lines.every((l: any) => shape(l, ["productId"], ["qty", "unitCost"]))
    )
      invalid();
    collection(p.expenses, ["label"], ["amount"]);
  }
  for (const x of s.sales)
    if (
      !Array.isArray(x.lines) ||
      !x.lines.every((l: any) =>
        shape(l, ["productId", "name"], ["qty", "price", "cost"]),
      )
    )
      invalid();
  for (const [k, v] of Object.entries(empty.settings))
    if (typeof s.settings[k] !== typeof v) invalid();
  return s;
}

function summary(d: State) {
  return (
    d.products.length +
    " productos · " +
    d.purchases.length +
    " compras · " +
    d.sales.length +
    " documentos · " +
    d.transactions.length +
    " movimientos financieros · " +
    (d.payments?.length || 0) +
    " abonos"
  );
}
export function Backup({
  data,
  revision,
  Modal,
  load,
  disabled,
  download,
}: {
  data: State;
  revision: number;
  Modal: React.ElementType;
  load: () => Promise<void>;
  disabled: boolean;
  download: Function;
}) {
  const [open, show] = useState(false),
    [candidate, choose] = useState<State | null>(null),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  async function preview(file?: File) {
    wait(true);
    warn("");
    choose(null);
    try {
      const value = file ? JSON.parse(await file.text()) : await previousCopy();
      if (!value) throw Error("No hay una copia anterior en este navegador.");
      const incoming = checked(value);
      if (
        !incoming.audit.length &&
        !incoming.products.length &&
        !incoming.sales.length &&
        !incoming.purchases.length &&
        !incoming.contacts.length &&
        !incoming.transactions.length
      )
        throw Error("El respaldo está vacío.");
      choose(incoming);
    } catch (e: any) {
      warn(
        e instanceof SyntaxError
          ? "El archivo no es un respaldo JSON válido."
          : e.message,
      );
    } finally {
      wait(false);
    }
  }
  async function restore() {
    if (!candidate || busy || disabled) return;
    if (
      revision &&
      !window.confirm(
        "¿Reemplazar los datos de este navegador? Se conservará una copia local del estado actual. No se combinarán los registros.",
      )
    )
      return;
    wait(true);
    try {
      await write(candidate, revision, true);
      await load();
      choose(null);
      show(false);
    } catch (e: any) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  function close() {
    if (!busy) {
      show(false);
      choose(null);
      warn("");
    }
  }
  return (
    <>
      <button
        className="btn secondary"
        disabled={disabled}
        onClick={() => show(true)}
      >
        <Smartphone size={16} />
        Pasar datos
      </button>
      {open && (
        <Modal title="Pasar datos entre dispositivos" onClose={close}>
          <div className="modalBody">
            <b>En este navegador</b>
            <p>{summary(data)}</p>
            <p>
              Esta opción transfiere una copia puntual. Los cambios posteriores
              se guardan por separado. Usa un solo dispositivo para registrar
              ventas hasta actualizar la otra copia.
            </p>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                download(
                  "mi-negocio-respaldo-" + today() + ".json",
                  JSON.stringify(data),
                )
              }
            >
              <Download size={16} />
              Exportar respaldo
            </button>
            <p>
              Transfiere el archivo en privado al otro dispositivo. Incluye
              clientes, finanzas y fotos. Importa solo archivos de tu negocio.
            </p>
            <label className="btn secondary">
              <Upload size={16} /> Importar respaldo
              <input
                type="file"
                hidden
                disabled={busy}
                accept=".json,application/json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) preview(f);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              className="textBtn"
              disabled={busy}
              onClick={() => preview()}
            >
              Recuperar copia previa a la última importación
            </button>
            {candidate && (
              <div className="panel">
                <b>{candidate.settings.name}</b>
                <p>{summary(candidate)}</p>
                <p>
                  Último registro · {candidate.audit[0]?.date || "Sin fecha"}
                </p>
                <p className="warn">
                  Se reemplazará la información de este navegador. No se sumarán
                  las dos copias.
                </p>
              </div>
            )}
            {error && (
              <p role="alert" className="warn">
                {error}
              </p>
            )}
          </div>
          <footer>
            <button className="btn secondary" disabled={busy} onClick={close}>
              Cerrar
            </button>
            {candidate && (
              <button
                className="btn primary"
                disabled={busy || disabled}
                onClick={restore}
              >
                Restaurar copia
              </button>
            )}
          </footer>
        </Modal>
      )}
    </>
  );
}

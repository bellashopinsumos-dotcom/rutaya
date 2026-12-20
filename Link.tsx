import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { connect, createQR, linked } from "./storage";
import type { State } from "./model";
let request = location.hash.match(/^#(activar|vincular)=([a-f0-9]{64})$/);
if (request)
  history.replaceState(null, "", location.pathname + location.search);
export function Link({
  data,
  revision,
  load,
  Modal,
  disabled,
}: {
  data: State;
  revision: number;
  load: () => Promise<void>;
  Modal: React.ElementType;
  disabled: boolean;
}) {
  const [show, toggle] = useState(!!request),
    [qr, setQR] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const start = request?.[1] === "activar";
  const cloud = linked();
  async function run() {
    wait(true);
    warn("");
    try {
      if (cloud) {
        setQR(await createQR());
      } else if (request) {
        if (
          !start &&
          revision &&
          !window.confirm(
            "Este navegador tiene registros propios. Se conservarán aparte, sin mezclarlos. ¿Abrir los datos del computador?",
          )
        )
          return;
        await connect(request[1], request[2], revision);
        request = null;
        await load();
        if (start) setQR(await createQR());
        else toggle(false);
      }
    } catch (e: any) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  function close() {
    if (!busy) {
      request = null;
      setQR("");
      toggle(false);
      warn("");
    }
  }
  return (
    <>
      {cloud && (
        <button
          className="btn secondary"
          disabled={disabled}
          onClick={() => {
            toggle(true);
            run();
          }}
        >
          Vincular celular
        </button>
      )}
      {show && (
        <Modal
          title={
            cloud
              ? "Vincular dispositivo"
              : start
                ? "Activar sincronización"
                : "Vincular con el computador"
          }
          onClose={close}
        >
          <div className="modalBody">
            {!cloud && (
              <>
                <p>
                  {start
                    ? "Verifica que estén tus registros antes de subir la primera copia cifrada. Hazlo solo en el computador original."
                    : "Este navegador podrá consultar y modificar los datos del negocio. Continúa solo si escaneaste el QR de tu propio computador."}
                </p>
                <b>
                  En este navegador · {data.products.length} productos ·{" "}
                  {data.purchases.length} compras · {data.sales.length}{" "}
                  documentos
                </b>
                {start && !revision && (
                  <p className="warn">
                    No hay datos locales. Abre el enlace en el navegador
                    original.
                  </p>
                )}
                {!start && revision > 0 && (
                  <p className="warn">
                    Los registros locales quedarán separados. Exporta un
                    respaldo antes de continuar si los necesitas.
                  </p>
                )}
              </>
            )}
            {cloud && qr && (
              <>
                <p>
                  Escanea con la cámara del celular y pulsa Vincular en el
                  navegador. El QR da acceso completo, dura cinco minutos y
                  sirve una sola vez.
                </p>
                <div style={{ textAlign: "center" }}>
                  <QRCodeSVG value={qr} size={244} marginSize={4} />
                </div>
                <p>
                  Si vence, genera otro desde Inicio. Conserva al menos un
                  navegador vinculado y exporta respaldos periódicamente.
                </p>
              </>
            )}
            {busy && <p>Conectando…</p>}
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
            <button
              className="btn primary"
              disabled={busy || disabled || (!cloud && start && !revision)}
              onClick={run}
            >
              {cloud
                ? "Generar otro QR"
                : start
                  ? "Activar y mostrar QR"
                  : "Vincular"}
            </button>
          </footer>
        </Modal>
      )}
    </>
  );
}

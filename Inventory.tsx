import React, { useState } from "react";
import { State, Sale, Product, reservations, money, sum } from "./model";
import { buyer } from "./pos";
export function Inventory({
  data,
  view,
  filtered,
  Photo,
  adjust,
}: {
  data: State;
  view: (x: Sale) => void;
  filtered: (p: Product) => boolean;
  Photo: React.ElementType;
  adjust: (p: Product, kind: string) => void;
}) {
  const [filter, choose] = useState("Disponibles");
  const info = reservations(data);
  const rows = data.products.map((p) => ({ p, ...info(p) }));
  const filters: Record<string, (r: (typeof rows)[number]) => boolean> = {
    Disponibles: (r) => r.p.active && r.free > 0,
    Reservados: (r) => r.reserved > 0 || r.quoted > 0,
    Agotados: (r) => !r.p.stock,
    Todos: () => true,
  };
  if (filter === "Revisar" || rows.some((x) => x.shortage)) filters.Revisar = (r) => !!r.shortage;
  const visible = rows
    .filter((r) => filters[filter](r) && filtered(r.p))
    .sort((a, b) => a.p.name.localeCompare(b.p.name, "es", { numeric: true }));
  return (
    <div className="wh">
      <div className="whTabs">
        {Object.entries(filters).map(([name, test]) => (
          <button
            key={name}
            aria-pressed={name === filter}
            onClick={() => choose(name)}
          >
            {name} <b>{rows.filter((r) => test(r) && filtered(r.p)).length}</b>
          </button>
        ))}
      </div>
      <p className="muted">
        Los filtros cuentan referencias. Una referencia con unidades libres y
        apartadas aparece en ambos grupos.
      </p>
      {filters.Revisar && (
        <p className="warn">
          Hay más reservas que unidades físicas. En Revisar puedes comprobar si
          también apartaste a mano una cotización.
        </p>
      )}
      {!visible.length && (
        <p className="muted">
          Sin resultados en este grupo. Prueba con Todos o cambia la búsqueda.
        </p>
      )}
      {visible.map(({ p, free, reserved, quotes, shortage, label }) => {
        const transit = sum(
          data.purchases
            .filter((x) => x.status === "En tránsito")
            .flatMap((x) =>
              x.lines.filter((l) => l.productId === p.id).map((l) => l.qty),
            ),
        );
        return (
          <article key={p.id}>
            <div className="whMain">
              <div className="productCell">
                <Photo src={p.photo} />
                <div>
                  <b>{p.name}</b>
                  <small>
                    {[p.sku, p.brand, p.size].filter(Boolean).join(" · ")}
                  </small>
                </div>
              </div>
              <span
                className={
                  shortage ? "warn" : free && p.active ? "whGreen" : "muted"
                }
              >
                {label}
              </span>
              <div className="whCounts">
                <div>
                  Disponible<b className="whGreen">{p.active ? free : 0}</b>
                </div>
                <div>
                  Reservado<b>{reserved}</b>
                </div>
              </div>
              <button
                className="btn secondary"
                disabled={!free || !p.active}
                onClick={() => adjust(p, "Reservar")}
              >
                Reservar
              </button>
            </div>
            {quotes.map(({ doc, qty }, i) => (
              <button
                className="whQuote"
                key={doc.id + i}
                onClick={() => view(doc)}
              >
                {qty} × {buyer(data, doc)} · {doc.number} · {doc.date} · Ver
                cotización →
              </button>
            ))}
            {p.reserved > 0 && (
              <button
                className="whQuote"
                onClick={() => adjust(p, "Liberar reserva")}
              >
                Reserva manual · {p.reserved} · Liberar →
              </button>
            )}
            {shortage > 0 && (
              <div className="warn">
                Faltan {shortage} unidades para cubrir las reservas.
              </div>
            )}
            <details>
              <summary>Detalle físico y costos</summary>
              <p>
                Físico total {p.stock} (incluye las reservas) · Tester{" "}
                {p.testers} · Dañado {p.damaged} · En tránsito {transit}
              </p>
              <p>
                Costo unitario {money(p.cost, 2)} · Valor físico{" "}
                {money(p.cost * p.stock)}
              </p>
            </details>
          </article>
        );
      })}
    </div>
  );
}

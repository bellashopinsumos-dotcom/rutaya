import React, { useState } from "react";
import {
  Plus,
  Minus,
  Trash2,
  Search,
  ShoppingBag,
  Check,
  ArrowRight,
} from "lucide-react";
import {
  State,
  Product,
  Sale,
  Contact,
  uid,
  today,
  money,
  sum,
  gross,
  priceRule,
} from "./model";

type Row = { p: Product; qty: string; price: string; discount: string };
type Props = {
  data: State;
  type: Sale["type"];
  methods: string[];
  save: (d: State, e: string) => Promise<boolean>;
  close: () => void;
  view: (s: Sale) => void;
  saving: boolean;
  error: string;
  Modal: React.ElementType;
  Photo: React.ElementType;
};
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
import { reservations, paid } from "./model";
export const buyer = (data: State, x: Sale) =>
  x.buyer ||
  data.contacts.find((c) => c.id === x.customer)?.name ||
  "Consumidor final";
export function Desk({
  data,
  type,
  methods,
  save,
  close,
  view,
  saving,
  error,
  Modal,
  Photo,
}: Props) {
  const info = reservations(data),
    stock = (p: Product) => info(p).free;
  const [rows, setRows] = useState<Row[]>([]),
    [q, search] = useState(""),
    [date, setDate] = useState(today),
    [due, setDue] = useState(""),
    [method, pay] = useState(methods[0]),
    [customer, select] = useState(""),
    [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [notes, note] = useState(""),
    [cash, receive] = useState(""),
    [past, history] = useState(false),
    [reason, explain] = useState(""),
    [review, preview] = useState(false);
  const real = type === "Venta",
    bill = real && method === "Efectivo",
    s = data.settings;
  const products = data.products.filter(
    (p) =>
      p.active &&
      stock(p) > 0 &&
      normalize([p.name, p.brand, p.size, p.sku, p.barcode].join(" ")).includes(
        normalize(q),
      ),
  );
  function edit(p: Product, v: Partial<Row>) {
    setRows((old) => old.map((r) => (r.p.id === p.id ? { ...r, ...v } : r)));
  }
  function add(p: Product) {
    const r = rows.find((r) => r.p.id === p.id);
    if (r) edit(p, { qty: String(+r.qty + 1) });
    else
      setRows([
        {
          p,
          qty: "1",
          price: String(p.price || priceRule(p.cost, s).target),
          discount: "",
        },
        ...rows,
      ]);
    search("");
  }
  const lines = rows.map(({ p, qty, price, discount }) => ({
    productId: p.id,
    name: p.name,
    sku: p.sku,
    qty: +qty,
    base: +price,
    price: +price - Number(discount),
    cost: p.cost,
  }));
  const units = sum(lines.map((l) => l.qty)),
    total = sum(lines.map((l) => l.price * l.qty)),
    cost = sum(lines.map((l) => l.cost * l.qty)),
    sub = sum(lines.map((l) => l.base * l.qty));
  const low = lines.some((l) => l.price < priceRule(l.cost, s).min),
    exception = real && low;
  const invalid = lines.find(
    (l, i) =>
      !Number.isSafeInteger(l.qty) ||
      l.qty < 1 ||
      l.qty > stock(rows[i].p) ||
      !Number.isSafeInteger(l.base) ||
      !Number.isSafeInteger(l.price) ||
      l.price <= 0 ||
      l.price > l.base,
  );
  const received = bill && cash ? +cash : total;
  const who =
    customer === "new"
      ? name.trim()
      : data.contacts.find((c) => c.id === customer)?.name ||
        "Consumidor final";
  const credit = real && method === "Crédito";
  const problem =
    credit && !customer
      ? "Selecciona o crea el cliente del crédito."
      : credit && due && due < date
        ? "El vencimiento debe ser igual o posterior a la venta."
        : !lines.length
          ? "Agrega una referencia para empezar."
          : invalid
            ? "Revisa cantidad, precio y descuento de " + invalid.name
            : !Number.isSafeInteger(total)
              ? "Total inválido"
              : !date || date > today()
                ? "Verifica la fecha."
                : customer === "new" && !who
                  ? "Escribe el nombre del cliente."
                  : bill &&
                      (!Number.isSafeInteger(received) || received < total)
                    ? "Falta efectivo para cubrir la venta."
                    : "";
  async function confirm() {
    if (problem || saving || !review) return;
    const client: Contact | undefined =
      customer === "new"
        ? {
            id: uid(),
            name: who,
            type: "Cliente",
            phone: phone.trim(),
            document: "",
            email: "",
            address: "",
            notes: "",
          }
        : undefined;
    const number =
      s.prefix + "-" + String(data.sales.length + 1).padStart(5, "0");
    const sale: Sale = {
      id: uid(),
      number,
      customer: client?.id || customer,
      buyer: who,
      date,
      type,
      method: real ? method : "",
      due: credit ? due : undefined,
      notes,
      lines,
      total,
      cost,
      status: "Confirmada",
      cash: bill ? received : undefined,
      historical: real && past,
      exception: exception
        ? reason.trim() || "Precio acordado por debajo del mínimo sugerido"
        : undefined,
    };
    const qty = new Map(lines.map((l) => [l.productId, l.qty]));
    const products = real
      ? data.products.map((p) =>
          qty.has(p.id) ? { ...p, stock: p.stock - qty.get(p.id)! } : p,
        )
      : data.products;
    const movements = [
      ...lines.map((l) => ({
        id: uid(),
        date,
        productId: l.productId,
        kind: real ? "Venta" : "Reserva por cotización",
        qty: real ? -l.qty : l.qty,
        note: number,
      })),
      ...data.movements,
    ];
    if (
      await save(
        {
          ...data,
          products,
          movements,
          contacts: client ? [client, ...data.contacts] : data.contacts,
          sales: [sale, ...data.sales],
        },
        type +
          " " +
          number +
          " · " +
          date +
          (exception
            ? " · Bajo mínimo sugerido" +
              (reason.trim() ? " · " + reason.trim() : "")
            : ""),
      )
    )
      view(sale);
  }
  return (
    <Modal
      wide
      title={
        review
          ? "Revisar " + type.toLowerCase()
          : real
            ? "Nueva venta"
            : "Nueva cotización · Reserva de inventario"
      }
      onClose={() => {
        if (
          !saving &&
          (!rows.length || window.confirm("¿Descartar este borrador?"))
        )
          close();
      }}
    >
      <div className="modalBody desk" key={String(review)}>
        <div>
          {!review && (
            <>
              <label className="lookup">
                <Search size={18} />
                <input
                  autoFocus
                  placeholder="Buscar por nombre, marca, referencia o código"
                  aria-label="Buscar producto"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && products.length === 1)
                      e.currentTarget.parentElement?.nextElementSibling
                        ?.querySelector("button")
                        ?.click();
                  }}
                />
              </label>
              <div className="picks">
                {products.map((p) => {
                  const n = Number(rows.find((r) => r.p.id === p.id)?.qty || 0);
                  return (
                    <button
                      key={p.id}
                      disabled={stock(p) <= n}
                      onClick={() => add(p)}
                    >
                      <Photo src={p.photo} />
                      <span>
                        <b>{p.name}</b>
                        <small>
                          {[p.sku, p.size, stock(p) + " disp."]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                        <strong>
                          {money(p.price || priceRule(p.cost, s).target)}
                        </strong>
                      </span>
                      {n ? <em>×{n}</em> : <Plus size={16} />}
                    </button>
                  );
                })}
                {!products.length && (
                  <p>Sin resultados. Revisa la búsqueda o el catálogo.</p>
                )}
              </div>
            </>
          )}
          <div className="pair cartTitle">
            <ShoppingBag size={17} /> {review ? who : "Productos"}{" "}
            <small>
              {rows.length} ref. · {units} uds.
            </small>
          </div>
          {!rows.length && (
            <div className="start">
              Selecciona las lociones arriba. Toca de nuevo para sumar otra
              unidad.
            </div>
          )}
          {rows.map(({ p, qty, price, discount }, i) => {
            const l = lines[i],
              rule = priceRule(p.cost, s),
              n = +qty;
            return (
              <article key={p.id}>
                <div className="pair">
                  <b>{p.name}</b>
                  <strong>{money(l.price * n)}</strong>
                  {!review && (
                    <button
                      aria-label={"Quitar " + p.name}
                      onClick={() =>
                        setRows(rows.filter((r) => r.p.id !== p.id))
                      }
                    >
                      <Trash2 size={17} />
                    </button>
                  )}
                </div>
                {review ? (
                  <p>
                    {n} × {money(l.price)}{" "}
                    {+discount > 0 &&
                      " · Descuento por unidad " + money(+discount)}
                  </p>
                ) : (
                  <>
                    <div className="rowFields">
                      <div className="field">
                        Cantidad
                        <div className="step">
                          <button
                            aria-label="Restar"
                            disabled={n <= 1}
                            onClick={() => edit(p, { qty: String(n - 1) })}
                          >
                            <Minus size={15} />
                          </button>
                          <input
                            aria-label={"Cantidad " + p.name}
                            type="number"
                            min="1"
                            value={qty}
                            onChange={(e) => edit(p, { qty: e.target.value })}
                          />
                          <button
                            aria-label="Sumar"
                            disabled={n >= stock(p)}
                            onClick={() => add(p)}
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                      </div>
                      <label className="field">
                        Precio unitario
                        <input
                          type="number"
                          min="1"
                          value={price}
                          onChange={(e) => edit(p, { price: e.target.value })}
                        />
                      </label>
                      <label className="field">
                        Descuento / ud. ($)
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={discount}
                          onChange={(e) =>
                            edit(p, { discount: e.target.value })
                          }
                        />
                      </label>
                    </div>
                    <div className="pair hints">
                      <span>{stock(p)} disp.</span>
                      <button
                        onClick={() =>
                          edit(p, { price: String(rule.target), discount: "" })
                        }
                      >
                        Sugerido {money(rule.target)}
                      </button>
                      <button
                        onClick={() =>
                          edit(p, { price: String(rule.min), discount: "" })
                        }
                      >
                        Mínimo sugerido {money(rule.min)}
                      </button>
                    </div>
                  </>
                )}
                {l.price < rule.min && (
                  <div className="warn">
                    Precio neto {money(l.price)} · Por debajo del mínimo
                    sugerido de {money(rule.min)}. Puedes continuar.
                  </div>
                )}
              </article>
            );
          })}
        </div>
        <aside>
          <h3>
            {review
              ? "Datos del documento"
              : "Datos de la " + type.toLowerCase()}
          </h3>
          {review ? (
            <>
              <p>
                {date} · {real ? method : "Se reservarán las unidades"}
                {credit && due && " · Vence " + due}
              </p>
              <p>{notes}</p>
              {exception && reason.trim() && (
                <p className="warn">Motivo de la rebaja · {reason}</p>
              )}
            </>
          ) : (
            <>
              <label className="field">
                Cliente
                <select
                  value={customer}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">Consumidor final</option>
                  <option value="new">＋ Nuevo cliente</option>
                  {data.contacts
                    .filter((c) => c.type === "Cliente")
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              {customer === "new" && (
                <>
                  <label className="field">
                    Nombre
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Celular (opcional)
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </label>
                </>
              )}
              <label className="field">
                Fecha
                <input
                  type="date"
                  max={today()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              {real && (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={past}
                      onChange={(e) => history(e.target.checked)}
                    />{" "}
                    Registrar una venta ya realizada
                  </label>
                  {exception && (
                    <label className="field">
                      Motivo de la rebaja (opcional, interno)
                      <input
                        value={reason}
                        onChange={(e) => explain(e.target.value)}
                      />
                    </label>
                  )}
                  <label className="field">
                    Medio de pago
                    <select
                      value={method}
                      onChange={(e) => pay(e.target.value)}
                    >
                      {methods.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  {credit && (
                    <>
                      <label className="field">
                        Vencimiento opcional
                        <input
                          type="date"
                          min={date}
                          value={due}
                          onChange={(e) => setDue(e.target.value)}
                        />
                      </label>
                      <p>
                        El saldo quedará por cobrar. Registra los abonos en
                        Finanzas.
                      </p>
                    </>
                  )}
                </>
              )}
              <label className="field">
                Nota del comprobante
                <input
                  value={notes}
                  onChange={(e) => note(e.target.value)}
                  placeholder="Opcional"
                />
              </label>
            </>
          )}
          <div className="pair">
            Subtotal <b>{money(sub)}</b>
          </div>
          <div className="pair">
            Descuentos <b>− {money(sub - total)}</b>
          </div>
          <div className="pair due">
            Total <strong>{money(total)}</strong>
          </div>
          {bill && (
            <>
              {review ? (
                <div className="pair">
                  Recibido <b>{money(received)}</b>
                </div>
              ) : (
                <label className="field">
                  Efectivo recibido
                  <input
                    type="number"
                    min="0"
                    placeholder="Vacío si paga exacto"
                    value={cash}
                    onChange={(e) => receive(e.target.value)}
                  />
                </label>
              )}
              <div className="pair">
                {received < total ? "Faltan" : "Cambio"}
                <b>{money(Math.abs(received - total))}</b>
              </div>
            </>
          )}
          <details>
            <summary>Rentabilidad · solo para ti</summary>
            <p>Costo {money(cost)}</p>
            <p>
              Utilidad bruta {money(total - cost)} ·{" "}
              {gross(total, cost).toFixed(1)}%
            </p>
          </details>
          {review && real && (
            <p>Se descontarán {units} unidades del inventario.</p>
          )}
        </aside>
      </div>
      <footer className="deskFoot">
        {(error || problem) && (
          <span className="warn" role="alert">
            {error || problem}
          </span>
        )}
        {review && (
          <button
            className="btn secondary"
            disabled={saving}
            onClick={() => preview(false)}
          >
            Editar
          </button>
        )}
        <button
          className="btn primary"
          disabled={!!problem || saving}
          key={String(review)}
          onClick={review ? confirm : () => preview(true)}
        >
          {review ? <Check size={16} /> : <ArrowRight size={16} />}
          {review
            ? real
              ? "Confirmar venta"
              : "Guardar y reservar"
            : "Revisar"}{" "}
          · {money(total)}
        </button>
      </footer>
    </Modal>
  );
}

export function Records({
  data,
  view,
}: {
  data: State;
  view: (x: Sale) => void;
}) {
  const [q, search] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [kind, filter] = useState("");
  const list = data.sales.filter(
    (x) =>
      (!kind || x.type === kind || x.status === kind) &&
      (!from || x.date >= from) &&
      (!to || x.date <= to) &&
      normalize(
        [
          buyer(data, x),
          x.number,
          x.method,
          ...x.lines.map((l) => l.name),
        ].join(" "),
      ).includes(normalize(q)),
  );
  return (
    <section className="panel records">
      <div className="filters">
        <label className="field">
          Buscar documento
          <input
            placeholder="Número, cliente o producto"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label className="field">
          Mostrar
          <select value={kind} onChange={(e) => filter(e.target.value)}>
            <option value="">Todos</option>
            <option>Venta</option>
            <option>Cotización</option>
            <option>Anulada</option>
          </select>
        </label>
        <label className="field">
          Desde
          <input
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label className="field">
          Hasta
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
      </div>
      {list.map((x) => (
        <button key={x.id} onClick={() => view(x)}>
          <span>
            <b>
              {x.number} · {x.type}
            </b>
            <small>
              {x.date} ·{" "}
              {x.type === "Cotización" && x.status === "Confirmada"
                ? "Reserva activa"
                : x.status}
            </small>
          </span>
          <span>
            {buyer(data, x)}
            <small>
              {x.lines.map((l) => l.qty + " × " + l.name).join(" · ")}
            </small>
          </span>
          <span>
            <strong>{money(x.total)}</strong>
            <small>
              {x.status === "Confirmada" &&
              (x.type !== "Venta" || x.method === "Crédito") &&
              paid(data, x.id)
                ? paid(data, x.id) === x.total
                  ? "Pagado"
                  : "Saldo " + money(x.total - paid(data, x.id))
                : x.type === "Venta"
                  ? x.method
                  : "Cotización"}
            </small>
          </span>
          <ArrowRight size={17} />
        </button>
      ))}
      {!list.length && <p>No hay documentos para mostrar.</p>}
    </section>
  );
}

import React, { useState } from "react";
import {
  State,
  paid,
  sum,
  money,
  today,
  uid,
  allocate,
  Payment,
} from "./model";
import { buyer } from "./pos";

type Entry = {
  id: string;
  date: string;
  label: string;
  category: string;
  incoming: boolean;
  amount: number;
  method: string;
  due?: string;
  loan?: boolean;
  purchase?: boolean;
};
export function ledger(data: State) {
  const accounts: Entry[] = [],
    flows: Entry[] = [];
  function push(e: Entry) {
    if (e.loan) {
      flows.push({ ...e, incoming: true, category: "Préstamo recibido" });
    }
    if (e.method === "Crédito" || e.loan) accounts.push(e);
    else flows.push(e);
  }
  for (const doc of data.sales)
    if (doc.type === "Cotización" && doc.status === "Confirmada")
      for (const p of data.payments || [])
        if (p.source === doc.id && !p.voided)
          flows.push({
            ...p,
            incoming: true,
            category: "Anticipo",
            label: doc.number + " · " + buyer(data, doc),
          });
  for (const x of data.sales)
    if (x.type === "Venta" && x.status === "Confirmada")
      push({
        id: x.id,
        date: x.date,
        label: x.number + " · " + buyer(data, x),
        category: "Venta",
        amount: x.total,
        incoming: true,
        method: x.method,
        due: x.due,
      });
  for (const p of data.purchases)
    if (p.status === "Recibido")
      push({
        id: p.id,
        date: p.receivedAt || p.date,
        label:
          p.number +
          " · " +
          (data.contacts.find((c) => c.id === p.supplier)?.name ||
            "Sin proveedor"),
        category: "Compra",
        amount: allocate(p).total,
        incoming: false,
        method: p.method || "Contado",
        due: p.due,
        purchase: true,
      });
  for (const t of data.transactions)
    push({
      id: t.id,
      date: t.date,
      label: t.description,
      category: t.category,
      amount: t.amount,
      method: t.method,
      incoming: !t.loan && t.type === "Ingreso",
      due: t.due,
      loan: t.loan,
    });
  const bills = accounts
    .map((e) => {
      const history = (data.payments || []).filter((p) => p.source === e.id);
      for (const p of history)
        if (!p.voided)
          flows.push({
            ...e,
            id: p.id,
            date: p.date,
            amount: p.amount,
            category: e.incoming
              ? "Cobro"
              : e.loan
                ? "Pago de préstamo"
                : "Pago · " + e.category,
            method: p.method,
            label: [e.label, p.note].filter(Boolean).join(" · "),
          });
      const collected = paid(data, e.id),
        balance = e.amount - collected;
      const status = !balance
        ? "Pagado"
        : e.due && e.due < today()
          ? "Vencido"
          : collected
            ? "Parcial"
            : "Pendiente";
      return { ...e, history, collected, balance, status };
    })
    .sort(
      (a, b) =>
        Number(!a.balance) - Number(!b.balance) ||
        (a.due || "9999").localeCompare(b.due || "9999"),
    );
  const total = (incoming: boolean) =>
    sum(flows.filter((e) => e.incoming === incoming).map((e) => e.amount));
  const debt = (incoming: boolean) =>
    sum(bills.filter((e) => e.incoming === incoming).map((e) => e.balance));
  return {
    flows: flows.sort((a, b) => b.date.localeCompare(a.date)),
    bills,
    income: total(true),
    out: total(false),
    owed: debt(false),
    pending: debt(true),
  };
}

type Props = {
  data: State;
  save: (s: State, event: string) => Promise<boolean>;
  methods: string[];
  saving: boolean;
  Modal: React.ElementType;
  error: string;
};
export function Finance({ data, save, methods, saving, Modal, error }: Props) {
  const { flows, bills, income, out, owed, pending } = ledger(data);
  const [filter, setFilter] = useState("Todos"),
    [kind, setKind] = useState("Todos"),
    [q, query] = useState(""),
    [id, select] = useState(""),
    [amount, setAmount] = useState(""),
    [date, setDate] = useState(today),
    [method, setMethod] = useState("Efectivo"),
    [note, setNote] = useState("");
  const bill = bills.find((b) => b.id === id),
    net = income - out;
  const groups = new Map<string, number>();
  for (const f of flows)
    if (!f.incoming)
      groups.set(f.category, (groups.get(f.category) || 0) + f.amount);
  let angle = 0;
  const parts = Array.from(groups)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], i) => {
      const start = angle;
      angle += out ? (360 * value) / out : 0;
      const color =
        ["#44d8a7", "#f7bc6d", "#8fadff", "#eb8baa", "#bc9aff"][i] ||
        "hsl(" + i * 137 + " 60% 65%)";
      return {
        name,
        value,
        color,
        stop: color + " " + start + "deg " + angle + "deg",
      };
    });
  const valid =
    bill &&
    Number.isSafeInteger(+amount) &&
    +amount > 0 &&
    +amount <= bill.balance &&
    date >= bill.date &&
    date <= today() &&
    method !== "Crédito";
  async function record() {
    if (!bill || !valid || saving) return;
    const p: Payment = {
      id: uid(),
      source: bill.id,
      balanceAfter: bill.balance - Number(amount),
      date,
      amount: +amount,
      method,
      note: note.trim(),
    };
    if (
      await save(
        { ...data, payments: [p, ...(data.payments || [])] },
        (bill.incoming ? "Cobro" : "Pago") +
          " · " +
          bill.label +
          " · " +
          money(+amount) +
          " · " +
          method,
      )
    )
      select("");
  }
  async function reverse(p: Payment) {
    const reason = window
      .prompt("¿Por qué anulas este abono de " + money(p.amount) + "?")
      ?.trim();
    if (!reason || saving || p.voided) return;
    await save(
      {
        ...data,
        payments: data.payments?.map((x) =>
          x.id === p.id ? { ...x, voided: reason } : x,
        ),
      },
      "Anulación de abono " + p.id + " · " + reason,
    );
  }
  const show = bills.filter(
    (b) =>
      filter === "Todos" ||
      (filter === "Por cobrar"
        ? b.incoming && b.balance
        : filter === "Por pagar"
          ? !b.incoming && b.balance
          : b.status === filter),
  );
  const list = flows.filter(
    (f) =>
      (kind === "Todos" || f.incoming === (kind === "Entradas")) &&
      [f.category, f.label, f.method, f.date]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <div className="fin">
      <div className="finTop">
        <section className="panel">
          <small>FLUJO NETO ACUMULADO</small>
          <h1 className={net < 0 ? "neg" : "pos"}>
            {net > 0 ? "+" : ""}
            {money(net)}
          </h1>
          <p>
            {net < 0
              ? "Salidas superiores a las entradas"
              : net > 0
                ? "Entradas superiores a las salidas"
                : "Entradas y salidas iguales"}{" "}
            · Sin saldo inicial
          </p>
          <div className="finStats">
            {[
              ["Entradas", income],
              ["Salidas", out],
              ["Por cobrar", pending],
              ["Por pagar", owed],
            ].map(([k, v]) => (
              <div key={k}>
                {k}
                <b>{money(+v)}</b>
              </div>
            ))}
          </div>
          <p>
            Flujo si cobras y pagas todo <b>{money(net + pending - owed)}</b>
          </p>
        </section>
        <section className="panel">
          <h2>Distribución de salidas</h2>
          <div className="pieBox">
            <div
              className="pie"
              aria-hidden
              style={{
                background: out
                  ? "conic-gradient(" + parts.map((p) => p.stop).join(",") + ")"
                  : "var(--border)",
              }}
            />
            <div>
              {parts.map((p) => (
                <div className="slice" key={p.name}>
                  <i style={{ background: p.color }} />
                  {p.name} · {((100 * p.value) / out).toFixed(1)}%{" "}
                  <b>{money(p.value)}</b>
                </div>
              ))}
              {!out && <p>Aún no hay salidas.</p>}
            </div>
          </div>
          <p>
            Incluye compras pagadas, gastos y pagos de deuda. Los préstamos
            recibidos aumentan la caja, no la utilidad.
          </p>
        </section>
      </div>
      <section className="panel">
        <h2>Créditos y abonos</h2>
        <p>
          Registra los abonos aquí para evitar duplicarlos como movimientos
          manuales.
        </p>
        <div className="tabs">
          {["Todos", "Por cobrar", "Por pagar", "Vencido", "Pagado"].map(
            (x) => (
              <button
                key={x}
                aria-pressed={filter === x}
                onClick={() => setFilter(x)}
              >
                {x}
              </button>
            ),
          )}
        </div>
        {show.map((b) => (
          <div className="bill" key={b.id}>
            <div>
              <small className={b.incoming ? "pos" : "neg"}>
                {b.incoming ? "POR COBRAR" : "POR PAGAR"} · {b.status}
              </small>
              <b>{b.label}</b>
              <small>
                {b.date}
                {b.due && " · Vence " + b.due}
              </small>
            </div>
            <div>
              Total {money(b.amount)}
              <b>Abonado {money(b.collected)}</b>
              <b>Saldo {money(b.balance)}</b>
            </div>
            <button
              className="btn secondary"
              onClick={() => {
                select(b.id);
                setAmount("");
                setDate(today());
                setNote("");
                setMethod("Efectivo");
              }}
            >
              {!b.balance
                ? "Ver historial"
                : b.incoming
                  ? "Registrar cobro"
                  : "Registrar pago"}
            </button>
          </div>
        ))}
        {!show.length && (
          <p>
            Sin créditos en esta vista. Selecciona Crédito al vender o comprar,
            o registra un préstamo recibido en Nuevo movimiento.
          </p>
        )}
      </section>
      <section className="panel">
        <h2>Movimientos de caja</h2>
        <div className="tabs">
          {["Todos", "Entradas", "Salidas"].map((x) => (
            <button
              key={x}
              aria-pressed={kind === x}
              onClick={() => setKind(x)}
            >
              {x}
            </button>
          ))}
        </div>
        <label className="field">
          Buscar
          <input
            value={q}
            onChange={(e) => query(e.target.value)}
            placeholder="Concepto, categoría, fecha o medio de pago"
          />
        </label>
        {list.map((f) => (
          <div className="pair flow" key={f.id}>
            <span>
              {f.category} · {f.label}
              <small>
                {f.date} · {f.method}
              </small>
            </span>
            <b className={f.incoming ? "pos" : "neg"}>
              {f.incoming ? "+" : "−"}
              {money(f.amount)}
            </b>
          </div>
        ))}
        {!list.length && <p>Sin movimientos para mostrar.</p>}
      </section>
      {bill && (
        <Modal
          title={bill.incoming ? "Cuenta por cobrar" : "Cuenta por pagar"}
          onClose={() => !saving && select("")}
        >
          <div className="modalBody">
            <b>{bill.label}</b>
            <div className="pair">
              Saldo pendiente <strong>{money(bill.balance)}</strong>
            </div>
            {bill.balance > 0 && (
              <>
                <label className="field">
                  Abono en pesos
                  <input
                    type="number"
                    min={1}
                    max={bill.balance}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <button
                  className="btn secondary"
                  onClick={() => setAmount(String(bill.balance))}
                >
                  Usar saldo completo
                </button>
                <div className="formGrid">
                  <label className="field">
                    Fecha
                    <input
                      type="date"
                      min={bill.date}
                      max={today()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Medio de pago
                    <select
                      value={method}
                      onChange={(e) => setMethod(e.target.value)}
                    >
                      {methods
                        .filter((m) => m !== "Crédito")
                        .map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                    </select>
                  </label>
                </div>
                <label className="field">
                  Nota o referencia
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                {valid ? (
                  <b>Nuevo saldo {money(bill.balance - Number(amount))}</b>
                ) : (
                  <small>
                    Ingresa un abono positivo hasta el saldo y una fecha entre{" "}
                    {bill.date} y hoy.
                  </small>
                )}
              </>
            )}
            <h3>Historial</h3>
            {bill.history.map((p) => (
              <div key={p.id} className="pair">
                <span>
                  {p.date} · {p.method} · {money(p.amount)} {p.note}
                </span>
                {p.voided ? (
                  <small>Anulado · {p.voided}</small>
                ) : (
                  <button
                    className="btn secondary"
                    disabled={saving}
                    onClick={() => reverse(p)}
                  >
                    Anular abono
                  </button>
                )}
              </div>
            ))}
            {error && <div role="alert">{error}</div>}
          </div>
          <footer>
            <button
              className="btn secondary"
              disabled={saving}
              onClick={() => select("")}
            >
              Cerrar
            </button>
            {bill.balance > 0 && (
              <button
                className="btn primary"
                disabled={!valid || saving}
                onClick={record}
              >
                Guardar abono
              </button>
            )}
          </footer>
        </Modal>
      )}
    </div>
  );
}

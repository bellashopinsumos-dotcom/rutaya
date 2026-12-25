import React, { useState } from "react";
import {
  State,
  Sale,
  paid,
  sum,
  money,
  today,
  uid,
  allocate,
  Payment,
} from "./model";
import { buyer } from "./pos";

export function collectionSummary(data: State) {
  const docs = new Map(
    data.sales.filter((d) => d.status === "Confirmada").map((d) => [d.id, d]),
  );
  const rows = (data.payments || [])
    .filter((p) => docs.has(p.source))
    .map((p) => ({ ...p, doc: docs.get(p.source)! }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const active = rows.filter((p) => !p.voided),
    advances = active.filter((p) => p.doc.type !== "Venta");
  const sales = sum(
    [...docs.values()]
      .filter((d) => d.type === "Venta")
      .map((d) => (d.method === "Crédito" ? paid(data, d.id) : d.total)),
  );
  const deposits = sum(advances.map((p) => p.amount));
  return { rows, sales, deposits, total: sales + deposits, active, advances };
}

type Entry = {
  quote?: boolean;
  detail?: string;
  origin?: string;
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
  for (const x of data.sales) {
    if (x.status !== "Confirmada") continue;
    const quote = x.type === "Cotización";
    push({
      id: x.id,
      date: x.date,
      label: x.number + " · " + buyer(data, x),
      detail: x.lines.map((l) => l.qty + " × " + l.name).join(" · "),
      category: quote ? "Reserva" : "Venta",
      quote,
      amount: x.total,
      incoming: true,
      method: quote ? "Crédito" : x.method,
      due: x.due,
    });
  }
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
        detail: [
          ...p.lines.map(
            (l) =>
              l.qty +
              " × " +
              (data.products.find((x) => x.id === l.productId)?.name ||
                "Producto") +
              " · " +
              money(l.qty * l.unitCost),
          ),
          ...p.expenses.map((e) => e.label + " · " + money(e.amount)),
        ].join(" / "),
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
            origin: e.id,
            date: p.date,
            amount: p.amount,
            category: e.incoming
              ? e.quote
                ? "Anticipo de reserva"
                : p.advance
                  ? "Anticipo aplicado"
                  : "Cobro · " + e.category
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
    confirmedPending: sum(
      bills.filter((b) => b.incoming && !b.quote).map((b) => b.balance),
    ),
    quotePending: sum(bills.filter((b) => b.quote).map((b) => b.balance)),
    debtPaid: sum(bills.filter((b) => !b.incoming).map((b) => b.collected)),
    sold: sum(
      data.sales
        .filter((x) => x.type === "Venta" && x.status === "Confirmada")
        .map((x) => x.total),
    ),
    collections: collectionSummary(data),
  };
}

// Agrupa únicamente movimientos realmente cobrados/pagados. Las ventas a crédito
// sin cobro no son caja; los pagos sin medio específico no se atribuyen a Nequi ni efectivo.
const cashMethods = ["Efectivo", "Nequi", "Daviplata", "Transferencia", "Tarjeta"];
export function cashMethod(method:string|undefined){
  const key=(method||"").trim().toLowerCase();
  return cashMethods.find(m=>m.toLowerCase()===key)||"Sin identificar";
}
export function methodBalances(flows:Entry[]){
  const rows=new Map([...cashMethods,"Sin identificar"].map(method=>[method,{method,income:0,out:0,count:0}]));
  for(const f of flows){
    const row=rows.get(cashMethod(f.method))!;
    if(f.incoming)row.income+=f.amount;else row.out+=f.amount;
    row.count++;
  }
  return [...rows.values()].map(r=>({...r,balance:r.income-r.out}));
}
function CashBalances({book,onMethod}:{book:ReturnType<typeof ledger>;onMethod?:(method:string)=>void}){
  const balances=methodBalances(book.flows);
  const cards=balances.filter(r=>r.method!=="Sin identificar"&&(r.count>0||["Efectivo","Nequi"].includes(r.method)));
  const unidentified=balances.find(r=>r.method==="Sin identificar")!;
  return <div className="cash15">
    <div className="cash15heading">
      <h3>¿Cuánto debería tener?</h3>
      <small>Saldo estimado del negocio por medio de pago</small>
    </div>
    <div className="cash15grid">
      {cards.map(row=><div className="cash15card" key={row.method}>
        <span className="cash15label">{row.method}</span>
        <strong className={row.balance<0?"cash15negative":"cash15positive"}>{money(row.balance)}</strong>
        <div className="cash15detail"><span>Entradas <b>{money(row.income)}</b></span><span>Salidas <b>{money(row.out)}</b></span></div>
        {onMethod&&<button className="textBtn" onClick={()=>onMethod(row.method)}>Ver movimientos</button>}
      </div>)}
    </div>
    {unidentified.count>0&&<div className="cash15warning">
      <b>Medio de pago sin identificar: {money(unidentified.balance)}</b>
      <small>Entradas {money(unidentified.income)} · Salidas {money(unidentified.out)} · {unidentified.count} movimientos. No se asignan a Efectivo ni Nequi (por ejemplo, compras registradas como Contado u Otro).</small>
      {onMethod&&<button className="textBtn" onClick={()=>onMethod("Sin identificar")}>Revisar movimientos</button>}
    </div>}
    <small className="cash15foot">Entradas cobradas menos salidas pagadas, sin saldo inicial ni traslados entre medios que no se hayan registrado. No es un saldo bancario consultado en tiempo real. Un saldo negativo indica salidas registradas superiores a las entradas de ese medio.</small>
  </div>
}

export function Summary({
  data,
  go,
  onMethod,
  book = ledger(data),
}: {
  data: State;
  go?: () => void;
  onMethod?: (method:string)=>void;
  book?: ReturnType<typeof ledger>;
}) {
  const c = book.collections,
    credit = sum(
      c.active
        .filter((p) => p.doc.type === "Venta" && p.doc.method === "Crédito")
        .map((p) => p.amount),
    );
  const metrics = [
    ["Total vendido", book.sold, "Ventas confirmadas"],
    ["Recibido de clientes", c.total, "Contado + abonos y anticipos"],
    [
      "Por cobrar con reservas",
      book.pending,
      money(book.confirmedPending) +
        " en firme · " +
        money(book.quotePending) +
        " en reservas",
    ],
    ["Por pagar", book.owed, "Saldo de préstamos, compras y gastos a crédito"],
    ["Ventas de contado", c.sales - credit, "Pagadas al vender"],
    ["Abonos a ventas", credit, "Incluye anticipos ya facturados"],
    ["Anticipos de reservas", c.deposits, "Cotizaciones todavía sin facturar"],
    ["Abonos a deudas", book.debtPaid, "Pagos realizados a acreedores"],
  ] as const;
  return (
    <section className="panel sum12">
      <div className="panelTitle">
        <h2>Dinero del negocio</h2>
        {go && (
          <button className="textBtn" onClick={go}>
            Ver Finanzas →
          </button>
        )}
      </div>
      <CashBalances book={book} onMethod={onMethod}/>
      <div className="metrics12">
        {metrics.map(([label, value, desc]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{money(value)}</strong>
            <small>{desc}</small>
          </div>
        ))}
      </div>
      <div className="net12">
        <span>
          Flujo neto registrado <b>{money(book.income - book.out)}</b>
        </span>
        <small>
          Entradas {money(book.income)} menos salidas {money(book.out)} · Sin
          saldo inicial
        </small>
      </div>
    </section>
  );
}
type Props = {
  view: (doc: Sale) => void;
  data: State;
  save: (s: State, event: string) => Promise<boolean>;
  methods: string[];
  saving: boolean;
  Modal: React.ElementType;
  error: string;
};
export function Finance({
  view,
  data,
  save,
  methods,
  saving,
  Modal,
  error,
}: Props) {
  const book = ledger(data);
  const { flows, bills, income, out, owed, pending } = book;
  const [filter, setFilter] = useState("Todos"),
    [kind, setKind] = useState("Todos"),
    [methodFilter,setMethodFilter]=useState("Todos"),
    [q, query] = useState(""),
    [id, select] = useState(""),
    [amount, setAmount] = useState(""),
    [date, setDate] = useState(today),
    [method, setMethod] = useState("Efectivo"),
    [note, setNote] = useState("");
  const bill = bills.find((b) => b.id === id),
    net = income - out;
  const [section, focus] = useState("");
  const loans = sum(
    data.transactions.filter((t) => t.loan).map((t) => t.amount),
  );
  const groupName = (f: Entry) =>
    f.category +
    " · " +
    (bills.find((b) => b.id === f.origin)?.label || f.label);
  const groups = new Map<string, number>();
  for (const f of flows)
    if (!f.incoming)
      groups.set(groupName(f), (groups.get(groupName(f)) || 0) + f.amount);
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
      advance: bill.quote,
      date,
      amount: +amount,
      method,
      note: note.trim(),
    };
    if (
      await save(
        { ...data, payments: [p, ...(data.payments || [])] },
        (bill.quote
          ? "Anticipo de reserva"
          : bill.incoming
            ? "Cobro"
            : "Pago") +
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
          : filter === "Reservas"
            ? b.quote
            : b.status === filter),
  );
  const list = flows.filter(
    (f) =>
      (kind === "Todos" || f.incoming === (kind === "Entradas")) &&
      (!section || groupName(f) === section) &&
      (methodFilter==="Todos"||cashMethod(f.method)===methodFilter) &&
      [f.category, f.label, f.detail, f.method, f.date]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <div className="fin">
      <Summary data={data} book={book} onMethod={method=>{setMethodFilter(method);setKind("Todos");focus("");query("");document.getElementById("flows12")?.scrollIntoView({behavior:"smooth"})}} />
      <div className="finTop">
        <section className="panel">
          <h2>Origen de las entradas</h2>
          <p>
            De los {money(income)} recibidos, {money(book.collections.total)}{" "}
            corresponden a clientes.
          </p>
          <div className="finStats">
            {[
              ["Préstamos recibidos", loans],
              ["Otros ingresos", income - loans - book.collections.total],
              ["Por cobrar en firme", book.confirmedPending],
              ["Por pagar", owed],
            ].map(([k, v]) => (
              <div key={k}>
                {k}
                <b>{money(+v)}</b>
              </div>
            ))}
          </div>
          <p>
            Al cobrar y pagar las cuentas en firme{" "}
            <b>{money(net + book.confirmedPending - owed)}</b>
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
                <button
                  className="slice"
                  key={p.name}
                  onClick={() => {
                    setKind("Salidas");
                    setMethodFilter("Todos");
                    focus(p.name);
                    query("");
                    document
                      .getElementById("flows12")
                      ?.scrollIntoView?.({ behavior: "smooth" });
                  }}
                >
                  <i style={{ background: p.color }} />
                  {p.name} · {((100 * p.value) / out).toFixed(1)}%{" "}
                  <b>{money(p.value)} ↘</b>
                </button>
              ))}
              {!out && <p>Aún no hay salidas.</p>}
            </div>
          </div>
          <p>
            Toca un concepto para ver los pagos y el detalle del pedido. Los
            préstamos recibidos se contabilizan en caja y se excluyen de la
            utilidad.
          </p>
        </section>
      </div>
      <section className="panel">
        <h2>Créditos y abonos</h2>
        <p>
          Por cobrar incluye los saldos de reservas. Al facturar, los anticipos
          se trasladan a la venta sin duplicarse.
        </p>
        <div className="tabs">
          {[
            "Todos",
            "Por cobrar",
            "Por pagar",
            "Reservas",
            "Vencido",
            "Pagado",
          ].map((x) => (
            <button
              key={x}
              aria-pressed={filter === x}
              onClick={() => setFilter(x)}
            >
              {x}
            </button>
          ))}
        </div>
        {show.map((b) => (
          <div className="bill" key={b.id}>
            <div>
              <small className={b.incoming ? "pos" : "neg"}>
                {b.incoming ? "POR COBRAR" : "POR PAGAR"} · {b.status}
              </small>
              <b>
                {b.category} · {b.label}
              </b>
              <small>{b.detail}</small>
              {data.sales.some((d) => d.id === b.id) && (
                <button
                  className="textBtn"
                  onClick={() => view(data.sales.find((d) => d.id === b.id)!)}
                >
                  Ver {b.quote ? "cotización" : "venta"} →
                </button>
              )}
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
      <section className="panel" id="flows12">
        <h2>Movimientos de caja</h2>
        {section && (
          <button className="textBtn" onClick={() => focus("")}>
            {section} × Quitar filtro
          </button>
        )}
        <div className="tabs">
          {["Todos", "Entradas", "Salidas"].map((x) => (
            <button
              key={x}
              aria-pressed={kind === x}
              onClick={() => {
                focus("");
                setKind(x);
              }}
            >
              {x}
            </button>
          ))}
        </div>
        <label className="field">
          Medio de pago
          <select value={methodFilter} onChange={e=>setMethodFilter(e.target.value)}>
            {["Todos",...cashMethods,"Sin identificar"].map(m=><option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="field">
          Buscar
          <input
            value={q}
            onChange={(e) => query(e.target.value)}
            placeholder="Concepto, categoría, fecha o medio de pago"
          />
        </label>
        <p>
          {list.length} movimientos · Entradas{" "}
          {money(sum(list.filter((x) => x.incoming).map((x) => x.amount)))} ·
          Salidas{" "}
          {money(sum(list.filter((x) => !x.incoming).map((x) => x.amount)))}
        </p>
        {list.map((f) => (
          <div className="pair flow" key={f.id}>
            <div>
              {f.category} · {f.label}
              {f.detail && (
                <details>
                  <summary>Ver detalle del documento</summary>
                  {f.detail}
                </details>
              )}
              <small>
                {f.date} · {f.method}
              </small>
            </div>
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

import React, { useState } from "react";
import { SlidersHorizontal, Columns3, Download, Search } from "lucide-react";
import { State, Product, reservations, money, gross } from "./model";
import { normalize } from "./pos";

const defaults = ["Costo real", "Precio de venta", "Margen bruto"];
const pref = "rutaya-columns-v1";
export function Products({
  data,
  edit,
  exportRows,
  Photo,
}: {
  data: State;
  edit: (p: Product) => void;
  exportRows: (rows: Product[]) => void;
  Photo: React.ElementType;
}) {
  const [columns, change] = useState<string[]>(() => {
    try {
      const c = JSON.parse(localStorage.getItem(pref) || "null");
      if (Array.isArray(c)) return c;
    } catch {}
    return defaults;
  });
  const [group, set] = useState("Disponibles"),
    [brand, choose] = useState(""),
    [category, pick] = useState(""),
    [sort, order] = useState("Nombre"),
    [query, search] = useState(""),
    [panel, open] = useState("");
  const info = reservations(data);
  const rows = data.products.map((p) => ({
    p,
    ...info(p),
    margin: gross(p.price, p.cost),
  }));
  type Item = (typeof rows)[number];
  const groups: Record<string, (x: Item) => boolean> = {
    Disponibles: (r) => r.p.active && r.free > 0,
    Reservados: (r) => r.reserved > 0 || r.quoted > 0,
    Agotados: (r) => r.p.stock === 0,
    Inactivos: (r) => !r.p.active,
    Todos: () => true,
  };
  const cells: Record<string, (r: Item) => React.ReactNode> = {
    "Costo real": (r) => money(r.p.cost, 2),
    "Precio de venta": (r) => <b>{money(r.p.price)}</b>,
    "Margen bruto": (r) => (
      <span style={{ color: r.margin < 0 ? "#ffa894" : "var(--green)" }}>
        {r.p.price ? r.margin.toFixed(1) + "%" : "—"}
      </span>
    ),
    Referencia: (r) => r.p.sku,
    Marca: (r) => r.p.brand,
    Categoría: (r) => r.p.category,
    Presentación: (r) => r.p.size,
    Disponible: (r) => (r.p.active ? r.free : 0),
    Reservado: (r) => r.reserved,
    Estado: (r) => (r.p.active ? r.label : "Inactivo"),
    Foto: (r) => <Photo src={r.p.photo} />,
  };
  function save(next: string[]) {
    change(next);
    try {
      localStorage.setItem(pref, JSON.stringify(next));
    } catch {}
  }
  const base = rows.filter(
    ({ p }) =>
      (!brand || brand === p.brand) &&
      (!category || category === p.category) &&
      normalize(
        [p.sku, p.name, p.barcode, p.brand, p.category, p.size].join(" "),
      ).includes(normalize(query)),
  );
  const sorts: Record<string, (a: Item, b: Item) => number> = {
    Nombre: (a, b) => a.p.name.localeCompare(b.p.name, "es", { numeric: true }),
    "Mayor precio": (a, b) => b.p.price - a.p.price,
    "Menor precio": (a, b) => a.p.price - b.p.price,
    "Mayor costo": (a, b) => b.p.cost - a.p.cost,
    "Mayor margen": (a, b) => b.margin - a.margin,
    "Más disponibles": (a, b) => b.free - a.free,
  };
  const list = base.filter(groups[group]).sort(sorts[sort]);
  const selected = Object.keys(cells).filter((k) => columns.includes(k));
  const options = (key: "brand" | "category") =>
    [...new Set(data.products.map((p) => p[key]).filter(Boolean))]
      .sort()
      .map((k) => <option key={k}>{k}</option>);
  return (
    <section className="panel catalog12">
      <div className="tools">
        <div className="search">
          <Search size={16} />
          <input
            value={query}
            placeholder="Nombre, marca o código"
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <div className="actions">
          <button
            className="btn secondary"
            aria-expanded={panel === "filters"}
            onClick={() => open(panel === "filters" ? "" : "filters")}
          >
            <SlidersHorizontal size={16} />
            Filtrar{brand || category ? " •" : ""}
          </button>
          <button
            className="btn secondary"
            aria-expanded={panel === "columns"}
            onClick={() => open(panel === "columns" ? "" : "columns")}
          >
            <Columns3 size={16} />
            Columnas
          </button>
          <button
            className="btn secondary"
            disabled={!list.length}
            onClick={() => exportRows(list.map((x) => x.p))}
          >
            <Download size={16} />
            Exportar
          </button>
        </div>
      </div>
      {panel === "filters" && (
        <div className="options12">
          <label className="field">
            Marca
            <select value={brand} onChange={(e) => choose(e.target.value)}>
              <option value="">Todas</option>
              {options("brand")}
            </select>
          </label>
          <label className="field">
            Categoría
            <select value={category} onChange={(e) => pick(e.target.value)}>
              <option value="">Todas</option>
              {options("category")}
            </select>
          </label>
          <label className="field">
            Ordenar por
            <select value={sort} onChange={(e) => order(e.target.value)}>
              {Object.keys(sorts).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <button
            className="textBtn"
            onClick={() => {
              choose("");
              pick("");
              order("Nombre");
              search("");
              set("Disponibles");
            }}
          >
            Restablecer filtros
          </button>
        </div>
      )}
      {panel === "columns" && (
        <div className="options12">
          {Object.keys(cells).map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={selected.includes(k)}
                onChange={(e) =>
                  save(
                    e.target.checked
                      ? [...selected, k]
                      : selected.filter((v) => v !== k),
                  )
                }
              />{" "}
              {k}
            </label>
          ))}
          <button className="textBtn" onClick={() => save(defaults)}>
            Vista sencilla
          </button>
        </div>
      )}
      <div className="whTabs">
        {Object.entries(groups).map(([k, test]) => (
          <button key={k} aria-pressed={k === group} onClick={() => set(k)}>
            {k} <b>{base.filter(test).length}</b>
          </button>
        ))}
      </div>
      <p className="muted">
        {list.length} referencias · Toca el nombre para editar.
      </p>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              {selected.map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.p.id}>
                <td>
                  <button
                    className="textBtn"
                    title={"Editar " + r.p.name + " · " + r.p.sku}
                    onClick={() => edit(r.p)}
                  >
                    {r.p.name}
                  </button>
                </td>
                {selected.map((k) => (
                  <td key={k} data-label={k}>
                    {cells[k](r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && (
        <p>
          Sin productos en este grupo. Prueba con Todos o cambia los filtros.
        </p>
      )}
    </section>
  );
}

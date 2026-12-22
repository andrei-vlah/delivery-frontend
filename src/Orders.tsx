import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Plus,
  SlidersHorizontal,
  Search,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { states, date, money, phone, useFetch, type Order } from "./api";
import { Button } from "./ui/button";
import { Badge, Feedback, Notice } from "./common";
const columns = {
  orderNumber: "Order number",
  customerName: "Customer",
  customerPhone: "Phone",
  status: "Status",
  amount: "Amount",
  createdAt: "Created (UTC)",
};
const fields = {
  orderNumber: "Order number",
  customerName: "Customer name",
  customerPhone: "Phone number",
  dateFrom: "From (UTC)",
  dateTo: "To (UTC)",
};
const kebab = (s: string) => s.replace(/[A-Z]/g, (x) => "-" + x.toLowerCase());
export default function Orders({ manage }: { manage: boolean }) {
  const location = useLocation();
  const [dismissed, dismiss] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, expand] = useState(false);
  const [params, set] = useSearchParams(),
    [error, warn] = useState("");
  const sort = params.get("sortBy") || "createdAt",
    asc = params.get("sortOrder") === "asc";
  const {
    data,
    error: failure,
    retry,
  } = useFetch<{
    data: Order[];
    pagination: { total: number; page: number; totalPages: number };
  }>("/orders?" + params);
  const { page, total, totalPages } = data?.pagination || {
    page: 1,
    total: 0,
    totalPages: 0,
  };
  function patch(values: Record<string, string>) {
    set({ ...Object.fromEntries(params), page: "1", ...values });
  }
  function filter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = new URLSearchParams(params);
    new FormData(e.currentTarget).forEach((value, key) => {
      const v = String(value).trim();
      if (v) next.set(key, v);
      else next.delete(key);
    });
    if (next.has("customerPhone") && !phone.test(next.get("customerPhone")!))
      return warn(
        "Use an international phone number starting with + and 8–15 digits.",
      );
    if (
      next.has("dateFrom") &&
      next.has("dateTo") &&
      next.get("dateFrom")! > next.get("dateTo")!
    )
      return warn("The end date must be on or after the start date.");
    next.delete("page");
    warn("");
    set(next);
    if (expanded) toggle.current?.focus();
    expand(false);
  }
  return (
    <>
      <header className="flex justify-between items-center mb-4">
        <h1>Orders</h1>
        {manage && (
          <Button asChild>
            <Link data-testid="create-order" to="/orders/new">
              <Plus />
              Create order
            </Link>
          </Button>
        )}
      </header>
      {location.state?.deleted && !dismissed && (
        <div className="success" role="status">
          Order deleted.
          <button aria-label="Dismiss" onClick={() => dismiss(true)}>
            x
          </button>
        </div>
      )}
      <Button
        variant="outline"
        ref={toggle}
        className="filter-toggle"
        aria-expanded={expanded}
        aria-controls="filters"
        onClick={() => expand(!expanded)}
      >
        <SlidersHorizontal /> Filters{" "}
        {Object.keys({ ...fields, courierId: "", status: "" }).filter((k) =>
          params.has(k),
        ).length || ""}
      </Button>
      <form
        id="filters"
        className={"panel filters" + (expanded ? " expanded" : "")}
        key={params.toString()}
        onSubmit={filter}
      >
        {Object.entries(fields).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              data-testid={"filter-" + kebab(key)}
              name={key}
              defaultValue={params.get(key) || ""}
              type={key.startsWith("date") ? "date" : "text"}
              placeholder={
                key === "customerName"
                  ? "Full or partial name"
                  : key === "customerPhone"
                    ? "+373…"
                    : "Exact order number"
              }
            />
          </label>
        ))}
        <label>
          Status
          <select
            name="status"
            data-testid="filter-status"
            defaultValue={params.get("status") || ""}
          >
            <option value="">All statuses</option>
            {Object.entries(states).map(([id, text]) => (
              <option key={id} value={id}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label>
          Courier ID
          <input
            name="courierId"
            type="number"
            min="1"
            placeholder="All couriers"
            defaultValue={params.get("courierId") || ""}
          />
        </label>
        <div className="filter-actions">
          <Notice error={error} />
          <div className="flex gap-2 justify-end">
            <Button
              variant="ghost"
              type="button"
              data-testid="reset-filters"
              onClick={(e) => {
                e.currentTarget.form?.reset();
                warn("");
                set({});
              }}
            >
              <RotateCcw />
              Reset
            </Button>
            <Button variant="outline" data-testid="apply-filters">
              <Search />
              Search
            </Button>
          </div>
        </div>
      </form>
      <section className="panel p-0 overflow-hidden">
        {!data ? (
          <Feedback error={failure} retry={retry} />
        ) : (
          <>
            <div className="manifest overflow-x-auto">
              <table role="table" aria-label="Orders">
                <thead role="rowgroup">
                  <tr role="row">
                    {Object.entries(columns).map(([key, label]) => {
                      const Icon =
                        sort !== key ? ArrowUpDown : asc ? ArrowUp : ArrowDown;
                      return (
                        <th
                          role="columnheader"
                          key={key}
                          aria-sort={
                            sort !== key
                              ? "none"
                              : asc
                                ? "ascending"
                                : "descending"
                          }
                        >
                          <button
                            className="flex gap-1 items-center"
                            aria-label={"Sort by " + label}
                            data-testid={"sort-" + kebab(key)}
                            onClick={() =>
                              patch({
                                sortBy: key,
                                sortOrder: sort === key && asc ? "desc" : "asc",
                              })
                            }
                          >
                            {label}
                            <Icon size={14} />
                          </button>
                        </th>
                      );
                    })}
                    <th>Courier</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {data.data.map((o) => (
                    <tr role="row" key={o.id} data-testid={"order-row-" + o.id}>
                      <td role="cell">
                        <Link
                          className="identifier"
                          data-testid={"order-link-" + o.id}
                          state={{ back: "/orders?" + params }}
                          to={"/orders/" + o.id}
                        >
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td role="cell" data-testid={"customer-" + o.id}>
                        {o.customerName}
                      </td>
                      <td role="cell" data-testid={"phone-" + o.id}>
                        {o.customerPhone}
                      </td>
                      <td role="cell">
                        <Badge id={"status-" + o.id} status={o.status} />
                      </td>
                      <td role="cell" data-testid={"amount-" + o.id}>
                        {money(o)}
                      </td>
                      <td role="cell" data-testid={"created-" + o.id}>
                        {date(o.createdAt)}
                      </td>
                      <td>
                        {o.courierId
                          ? o.courierUsername + " #" + o.courierId
                          : "Unassigned"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.data.length && (
              <p
                role="status"
                data-testid="orders-empty"
                className="p-10 text-center"
              >
                No orders found.
              </p>
            )}
            <footer className="flex flex-wrap items-center gap-3 p-4">
              <span className="mr-auto" data-testid="orders-total">
                {total} orders
              </span>
              <label className="flex items-center gap-2">
                Rows
                <select
                  className="w-auto mt-0"
                  data-testid="page-size"
                  value={params.get("limit") || 10}
                  onChange={(e) => patch({ limit: e.target.value })}
                >
                  {[5, 10, 20, 25, 50, 100].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <div className="pager">
                <Button
                  size="icon"
                  variant="outline"
                  aria-label="Previous page"
                  data-testid="previous-page"
                  disabled={page <= 1}
                  onClick={() => patch({ page: String(page - 1) })}
                >
                  <ChevronLeft />
                </Button>
                <span data-testid="page-info">
                  Page {page} of {Math.max(1, totalPages)}
                </span>
                <Button
                  size="icon"
                  variant="outline"
                  aria-label="Next page"
                  data-testid="next-page"
                  disabled={page >= totalPages}
                  onClick={() => patch({ page: String(page + 1) })}
                >
                  <ChevronRight />
                </Button>
              </div>
            </footer>
          </>
        )}
      </section>
    </>
  );
}

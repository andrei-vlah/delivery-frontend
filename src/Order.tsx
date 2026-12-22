import { canManage, type User } from "./api";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import {
  api,
  date,
  money,
  message,
  phone,
  states,
  useFetch,
  type Status,
  type Order,
} from "./api";
import { Button } from "./ui/button";
import { Badge, Feedback, Notice } from "./common";
function Back() {
  const loc = useLocation();
  return (
    <Link
      data-testid="back-orders"
      className="inline-flex items-center gap-2 mb-5 text-slate-600"
      to={loc.state?.back || "/orders"}
    >
      <ArrowLeft size={16} />
      Back to orders
    </Link>
  );
}
const customer = {
  customerName: "Customer name",
  customerPhone: "Phone number",
};
const route = {
  pickupAddress: "Pickup address",
  deliveryAddress: "Delivery address",
};
const fields = { ...customer, ...route };
const normalizeAddress = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();
const sameAddress = "Delivery address must differ from pickup address.";
const entryGroups = [
  { title: "Customer", items: customer, layout: "pair" },
  { title: "Delivery route", items: route, layout: "route" },
];
const detailGroups = [
  ...entryGroups,
  {
    title: "Order information",
    layout: "pair",
    items: { description: "Description", amount: "Amount" },
  },
  {
    title: "Activity",
    layout: "pair",
    items: {
      id: "Order ID",
      createdBy: "Created by",
      createdAt: "Created (UTC)",
      updatedAt: "Updated (UTC)",
    },
  },
];
const kebab = (s: string) => s.replace(/[A-Z]/g, (x) => "-" + x.toLowerCase());
export function Create() {
  const [errors, showErrors] = useState<Record<string, string>>({});
  function validation(key: string) {
    return {
      "aria-invalid": !!errors[key],
      "aria-describedby": errors[key] ? key + "-error" : undefined,
    };
  }
  function hint(key: string) {
    return (
      errors[key] && (
        <span
          className="hint"
          id={key + "-error"}
          data-testid={kebab(key) + "-error"}
        >
          {errors[key]}
        </span>
      )
    );
  }
  const navigate = useNavigate(),
    [error, set] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values: Record<string, string> = {};
    new FormData(e.currentTarget).forEach(
      (v, k) => (values[k] = String(v).trim()),
    );
    const problems: Record<string, string> = {};
    for (const [key, label] of Object.entries(fields))
      if (!values[key]) problems[key] = label + " is required.";
    if (
      values.deliveryAddress &&
      normalizeAddress(values.deliveryAddress) ===
        normalizeAddress(values.pickupAddress)
    )
      problems.deliveryAddress = sameAddress;
    if (values.customerPhone && !phone.test(values.customerPhone))
      problems.customerPhone =
        "Enter + followed by 8\u201315 digits, starting with a nonzero digit.";
    const [whole, fraction = ""] = values.amount.split(".");
    const amount = Number(whole + fraction.padEnd(2, "0"));
    if (!/^\d+(\.\d{1,2})?$/.test(values.amount))
      problems.amount =
        "Enter a nonnegative amount with up to two decimal places.";
    else if (!Number.isSafeInteger(amount))
      problems.amount = "Maximum amount is 90,071,992,547,409.91.";
    showErrors(problems);
    const first = Object.keys(problems)[0];
    if (first) {
      set("Check the highlighted fields");
      const field = e.currentTarget.elements.namedItem(first);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    if (!values.description) delete values.description;
    wait(true);
    set("");
    try {
      const { data } = await api.post<Order>("/orders", { ...values, amount });
      navigate("/orders/" + data.id, {
        replace: true,
        state: { created: true },
      });
    } catch (e) {
      set(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="sheet">
      <Back />
      <h1>Create order</h1>
      <form
        noValidate
        onSubmit={submit}
        className="panel entry mt-5"
        onInput={(e) => {
          const field = e.target;
          if (
            field instanceof HTMLInputElement &&
            (errors[field.name] ||
              (field.name === "pickupAddress" &&
                errors.deliveryAddress === sameAddress))
          ) {
            const remaining = { ...errors };
            delete remaining[field.name];
            if (field.name in route && errors.deliveryAddress === sameAddress) {
              const data = new FormData(e.currentTarget);
              if (
                normalizeAddress(String(data.get("pickupAddress"))) ===
                normalizeAddress(String(data.get("deliveryAddress")))
              )
                return;
              delete remaining.deliveryAddress;
            }
            showErrors(remaining);
            if (!Object.keys(remaining).length) set("");
          }
        }}
      >
        {entryGroups.map(({ title, items, layout }) => (
          <fieldset key={title}>
            <legend>{title}</legend>
            <div className={layout}>
              {Object.entries(items).map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    name={key}
                    {...validation(key)}
                    data-testid={kebab(key)}
                    required
                    type={key === "customerPhone" ? "tel" : "text"}
                    placeholder={
                      key === "customerPhone" ? "+37312345678" : undefined
                    }
                  />
                  {hint(key)}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <fieldset>
          <legend>Payment</legend>
          <div className="pair">
            <label>
              Amount
              <input
                name="amount"
                {...validation("amount")}
                data-testid="amount"
                required
                inputMode="decimal"
                placeholder="0.00"
              />
              {hint("amount")}
            </label>
            <label>
              Currency
              <select name="currency" data-testid="currency">
                {["MDL", "EUR", "USD"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
        <label className="notes">
          Description (optional)
          <textarea name="description" rows={2} data-testid="description" />
        </label>
        <div className="col-span-full">
          <Notice error={error} />
          <Button disabled={busy} data-testid="submit-order">
            {busy ? "Creating…" : "Create order"}
          </Button>
        </div>
      </form>
    </div>
  );
}
const next: Partial<Record<Status, Status>> = {
  CREATED: "CONFIRMED",
  CONFIRMED: "IN_DELIVERY",
  IN_DELIVERY: "DELIVERED",
};
const stages: Status[] = ["CREATED", "CONFIRMED", "IN_DELIVERY", "DELIVERED"];
function Progress({ status }: { status: Status }) {
  if (status === "CANCELLED")
    return (
      <p className="mt-4" data-testid="progress-cancelled">
        Delivery cancelled
      </p>
    );
  const current =
    status === "DELIVERED" ? stages.length : stages.indexOf(status);
  return (
    <ol
      className="progress"
      aria-label="Delivery progress"
      data-testid="delivery-progress"
    >
      {stages.map((stage, index) => {
        const state =
          index < current
            ? "completed"
            : index === current
              ? "current"
              : "upcoming";
        return (
          <li
            key={stage}
            data-state={state}
            aria-current={index === current ? "step" : undefined}
            data-testid={"progress-" + stage.toLowerCase().replaceAll("_", "-")}
          >
            <span aria-hidden="true">
              {state === "completed" ? <Check size={16} /> : index + 1}
            </span>
            {states[stage]}
            <span className="sr-only">, {state}</span>
          </li>
        );
      })}
    </ol>
  );
}
export function Details({ user }: { user: User }) {
  const manage = canManage(user.role),
    admin = user.role === "ADMIN";
  const { id } = useParams(),
    loc = useLocation(),
    navigate = useNavigate();
  const url = "/orders/" + id;
  const { data: o, error, retry } = useFetch<Order>(url);
  const dialog = useRef<HTMLDialogElement>(null);
  const [target, choose] = useState<Status>("CANCELLED"),
    [busy, wait] = useState(false),
    [failure, set] = useState(""),
    [success, notify] = useState(
      loc.state?.created ? "Order created successfully." : "",
    );
  useEffect(() => {
    if (loc.state?.created) navigate(loc.pathname, { replace: true });
  }, [loc.state, loc.pathname, navigate]);
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => notify(""), 5000);
    return () => window.clearTimeout(timer);
  }, [success]);
  function ask(s: Status) {
    choose(s);
    set("");
    notify("");
    dialog.current?.showModal();
  }
  async function change() {
    wait(true);
    try {
      await api.patch(url + "/status", { status: target });
      notify("Status changed to " + states[target] + ".");
      retry();
    } catch (e) {
      set(message(e));
      retry();
    } finally {
      dialog.current?.close();
      wait(false);
    }
  }

  async function modify(order: Order, courierId?: number | null) {
    if (busy) return;
    if (
      courierId === undefined
        ? !confirm("Permanently delete " + order.orderNumber + "?")
        : order.courierId &&
          !confirm(
            "Change the current courier assignment for " +
              order.orderNumber +
              "?",
          )
    )
      return;
    wait(true);
    set("");
    notify("");
    try {
      if (courierId === undefined) {
        await api.delete(url);
        navigate("/orders", { replace: true, state: { deleted: true } });
      } else {
        await api.patch(url + "/assign", { courierId });
        notify("Courier assignment updated.");
        retry();
      }
    } catch (e) {
      set(message(e));
      retry();
    } finally {
      wait(false);
    }
  }
  const advance = o && next[o.status];
  const cancel = target === "CANCELLED";
  const actions: Partial<Record<Status, string>> = {
    CONFIRMED: "Confirm order",
    IN_DELIVERY: "Start delivery",
    DELIVERED: "Mark as delivered",
    CANCELLED: "Cancel order",
  };
  return (
    <div className="sheet">
      <Back />
      {success && (
        <div className="success" role="status" data-testid="order-success">
          {success}
          <button
            data-testid="dismiss-success"
            aria-label="Dismiss"
            onClick={() => notify("")}
          >
            ×
          </button>
        </div>
      )}
      <Notice error={failure} />
      {!o ? (
        <Feedback error={error} retry={retry} />
      ) : (
        <>
          <header className="flex items-center gap-3 flex-wrap">
            <h1 data-testid="order-number">{o.orderNumber}</h1>
            <Badge id="order-status" status={o.status} />
          </header>
          <Progress status={o.status} />
          <div className="panel record">
            {detailGroups.map(({ title, items, layout }) => (
              <section key={title}>
                <h2>{title}</h2>
                <dl className={layout}>
                  {Object.entries(items)

                    .map(([key, label]) => (
                      <div key={key}>
                        <dt>{label}</dt>
                        <dd data-testid={"order-" + kebab(key)}>
                          {key === "createdBy"
                            ? (o.createdByUsername ?? o.createdBy)
                            : key === "amount"
                              ? money(o)
                              : key === "createdAt" || key === "updatedAt"
                                ? date(o[key])
                                : (o[key as keyof Order] ?? "—")}
                        </dd>
                      </div>
                    ))}
                </dl>
              </section>
            ))}
          </div>
          <section className="panel p-4 grid gap-3">
            <h2>Courier</h2>
            <p>
              {o.courierId
                ? o.courierUsername + " #" + o.courierId
                : "Unassigned"}
            </p>
            {manage &&
              (o.status === "CREATED" ||
                o.status === "CONFIRMED" ||
                (o.status === "IN_DELIVERY" && !o.courierId)) && (
                <Assignment
                  order={o}
                  busy={busy}
                  save={(id) => modify(o, id)}
                />
              )}
          </section>
          {admin && (
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => modify(o)}
            >
              Delete order
            </Button>
          )}
          {advance && (manage || user.role === "COURIER") && (
            <div className="flex gap-3 flex-wrap">
              {(advance === "CONFIRMED"
                ? manage
                : (admin ||
                    (user.role === "COURIER" && user.id === o.courierId)) &&
                  !!o.courierId) && (
                <Button
                  disabled={busy}
                  data-testid="advance-status"
                  onClick={() => ask(advance)}
                >
                  {actions[advance]}
                </Button>
              )}{" "}
              {manage && (
                <>
                  <Button
                    variant="outline"
                    className="text-red-700"
                    disabled={busy}
                    data-testid="cancel-order"
                    onClick={() => ask("CANCELLED")}
                  >
                    Cancel order
                  </Button>
                </>
              )}
            </div>
          )}
          <dialog
            ref={dialog}
            aria-labelledby="dialog-title"
            aria-describedby="transition"
            data-testid="status-dialog"
            onCancel={(e) => {
              if (busy) e.preventDefault();
            }}
          >
            <h2 id="dialog-title">{actions[target]}?</h2>
            <div id="transition">
              <p className="identifier">{o.orderNumber}</p>
              <p>
                {states[o.status]} &rarr; {states[target]}
              </p>
              <p>This cannot be undone.</p>
            </div>
            <div className="decisions">
              <Button
                disabled={busy}
                variant="outline"
                data-testid="dismiss-status"
                onClick={() => dialog.current?.close()}
              >
                {cancel ? "Keep order" : "Go back"}
              </Button>
              <Button
                disabled={busy}
                variant={cancel ? "destructive" : "default"}
                data-testid="confirm-status"
                onClick={change}
              >
                {busy
                  ? "Saving…"
                  : cancel
                    ? "Confirm cancellation"
                    : actions[target]}
              </Button>
            </div>
          </dialog>
        </>
      )}
    </div>
  );
}

function Assignment({
  order,
  busy,
  save,
}: {
  order: Order;
  busy: boolean;
  save: (id: number | null) => void;
}) {
  const [page, setPage] = useState(1);
  const { data, error, retry } = useFetch<{
    data: Pick<User, "id" | "username" | "fullName">[];
    pagination: { totalPages: number };
  }>(
    "/users?role=COURIER&isActive=true&limit=100&sortBy=username&sortOrder=asc&page=" +
      page,
  );
  const options = data?.data.filter((u) => u.id !== order.courierId);
  return (
    <div className="flex flex-wrap items-end gap-2">
      {!data ? (
        <Feedback error={error} retry={retry} />
      ) : (
        <>
          {options?.length ? (
            <form
              key={page}
              className="flex flex-wrap items-end gap-2 min-w-0"
              onSubmit={(e) => {
                e.preventDefault();
                save(Number(new FormData(e.currentTarget).get("id")));
              }}
            >
              <label className="min-w-0">
                Active couriers
                <select required name="id" defaultValue="">
                  <option value="">Choose courier</option>
                  {options.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.username} #{u.id} ({u.fullName})
                    </option>
                  ))}
                </select>
              </label>
              <Button disabled={busy}>
                {order.courierId ? "Reassign" : "Assign"}
              </Button>
            </form>
          ) : (
            <p>No available couriers on this page.</p>
          )}
          {page > 1 && (
            <Button onClick={() => setPage(page - 1)}>Previous</Button>
          )}
          {page < data.pagination.totalPages && (
            <Button onClick={() => setPage(page + 1)}>Next</Button>
          )}
        </>
      )}
      {order.courierId && (
        <Button disabled={busy} variant="outline" onClick={() => save(null)}>
          Unassign
        </Button>
      )}
    </div>
  );
}

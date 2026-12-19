import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useLocation, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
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
const fields = {
  customerName: "Customer name",
  customerPhone: "Phone number",
  pickupAddress: "Pickup address",
  deliveryAddress: "Delivery address",
};
const kebab = (s: string) => s.replace(/[A-Z]/g, (x) => "-" + x.toLowerCase());
export function Create() {
  const navigate = useNavigate(),
    [error, set] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values: Record<string, string> = {};
    new FormData(e.currentTarget).forEach(
      (v, k) => (values[k] = String(v).trim()),
    );
    for (const [key, label] of Object.entries(fields))
      if (!values[key]) return set(label + " is required.");
    if (!phone.test(values.customerPhone))
      return set(
        "Enter + followed by 8–15 digits, starting with a nonzero digit.",
      );
    if (!/^\d+(\.\d{1,2})?$/.test(values.amount))
      return set("Enter a nonnegative amount with up to two decimal places.");
    const [whole, fraction = ""] = values.amount.split(".");
    const amount = Number(whole + fraction.padEnd(2, "0"));
    if (!Number.isSafeInteger(amount))
      return set("Maximum amount is 90,071,992,547,409.91.");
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
    <div className="max-w-4xl">
      <Back />
      <h1>Create order</h1>
      <form
        noValidate
        onSubmit={submit}
        className="panel grid gap-5 sm:grid-cols-2 mt-6"
      >
        {Object.entries(fields).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              name={key}
              data-testid={kebab(key)}
              required
              type={key === "customerPhone" ? "tel" : "text"}
              placeholder={key === "customerPhone" ? "+37312345678" : undefined}
            />
          </label>
        ))}
        <label>
          Amount
          <input
            name="amount"
            data-testid="amount"
            required
            inputMode="decimal"
            placeholder="0.00"
          />
        </label>
        <label>
          Currency
          <select name="currency" data-testid="currency">
            {["MDL", "EUR", "USD"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="col-span-full">
          Description (optional)
          <textarea name="description" rows={4} data-testid="description" />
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
export function Details() {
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
  function ask(s: Status) {
    if (loc.state?.created) navigate(loc.pathname, { replace: true });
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
  const advance = o && next[o.status];
  const cancel = target === "CANCELLED";
  return (
    <div className="max-w-4xl">
      <Back />
      {success && (
        <div className="success" role="status" data-testid="order-success">
          {success}
          <button
            data-testid="dismiss-success"
            aria-label="Dismiss"
            onClick={() => {
              notify("");
              if (loc.state?.created) navigate(loc.pathname, { replace: true });
            }}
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
          <dl className="panel my-6 grid gap-6 sm:grid-cols-2">
            {Object.entries({
              ...fields,
              description: "Description",
              amount: "Amount",
              id: "Order ID",
              createdBy: "Created by",
              createdAt: "Created (UTC)",
              updatedAt: "Updated (UTC)",
            }).map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd data-testid={"order-" + kebab(key)}>
                  {key === "amount"
                    ? money(o)
                    : key === "createdAt" || key === "updatedAt"
                      ? date(o[key])
                      : (o[key as keyof Order] ?? "—")}
                </dd>
              </div>
            ))}
          </dl>
          {advance && (
            <div className="flex gap-3 flex-wrap">
              <Button data-testid="advance-status" onClick={() => ask(advance)}>
                Mark as {states[advance].toLowerCase()}
              </Button>
              <Button
                variant="outline"
                className="text-red-700"
                data-testid="cancel-order"
                onClick={() => ask("CANCELLED")}
              >
                Cancel order
              </Button>
            </div>
          )}
          <dialog
            ref={dialog}
            aria-labelledby="dialog-title"
            data-testid="status-dialog"
            onCancel={(e) => {
              if (busy) e.preventDefault();
            }}
          >
            <h2 id="dialog-title">
              {cancel ? "Cancel order?" : "Change order status?"}
            </h2>
            <p className="my-5">
              Change {o.orderNumber} from {states[o.status]} to {states[target]}
              ? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button
                disabled={busy}
                variant="outline"
                data-testid="dismiss-status"
                onClick={() => dialog.current?.close()}
              >
                Go back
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
                    : "Confirm change"}
              </Button>
            </div>
          </dialog>
        </>
      )}
    </div>
  );
}

import { useState, useEffect, type FormEvent } from "react";
import axios from "axios";
import { api, date, message, states, type User } from "./api";
import { Notice } from "./common";
import { Button } from "./ui/button";

type Job = {
  id: number;
  requestedBy: number;
  status: "PENDING" | "PROCESSING" | "FAILED" | "COMPLETED";
  createdAt: string;
  expiresAt: string | null;
  recordCount: number | null;
  errorCode: string | null;
};
function tracked(key: string): number[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(ids)
      ? ids.filter((id) => Number.isSafeInteger(id) && id > 0)
      : [];
  } catch {
    return [];
  }
}
export default function Reports({ user }: { user: User }) {
  const key = "reports:" + api.defaults.baseURL + ":" + user.id;
  const [ids, set] = useState(() => tracked(key));
  const [busy, wait] = useState(false),
    [error, warn] = useState("");
  function update(next: number[]) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn("Browser storage unavailable. Tracking will be lost on refresh.");
    }
  }
  async function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const filters: Record<string, string | number> = {};
    new FormData(e.currentTarget).forEach((v, k) => {
      if (v) filters[k] = k === "courierId" ? Number(v) : String(v);
    });
    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo)
      return warn("Check your date range.");
    wait(true);
    warn("");
    try {
      const { data } = await api.post("/reports", filters);
      update([...new Set<number>([data.id, ...ids, ...tracked(key)])]);
    } catch (e) {
      warn(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="grid gap-4">
      <h1>Reports</h1>
      <p>
        Export up to 1,000 orders or 512 KiB per CSV. Finished reports expire
        after seven days.
      </p>
      <form className="panel controls" onSubmit={generate}>
        <label>
          From (UTC)
          <input type="date" name="dateFrom" />
        </label>
        <label>
          To (UTC)
          <input type="date" name="dateTo" />
        </label>
        <label>
          Status
          <select name="status">
            <option value="">All statuses</option>
            {Object.entries(states).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Courier ID
          <input
            type="number"
            name="courierId"
            min="1"
            placeholder="All couriers"
          />
        </label>
        <Button disabled={busy}>
          {busy ? "Submitting..." : "Generate CSV"}
        </Button>
      </form>
      <Notice error={error} />
      <h2>Your reports on this browser</h2>
      {!ids.length && <p>No reports tracked yet.</p>}
      {ids.map((id) => (
        <Report
          key={id}
          id={id}
          owner={user.id}
          forget={() => {
            if (confirm("Remove this report from browser history?"))
              update(ids.filter((i) => i !== id));
          }}
        />
      ))}
    </div>
  );
}
function Report({
  id,
  owner,
  forget,
}: {
  id: number;
  owner: number;
  forget: () => void;
}) {
  const [job, set] = useState<Job>(),
    [error, warn] = useState(""),
    [version, retry] = useState(0),
    [busy, wait] = useState(false),
    [expired, expire] = useState(false);
  const url = "/reports/" + id;
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const { data } = await api.get<Job>(url, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (data.requestedBy !== owner) return expire(true);
        set(data);
        if (data.status === "PENDING" || data.status === "PROCESSING")
          timer = window.setTimeout(poll, 5000);
        else if (data.expiresAt)
          timer = window.setTimeout(
            () => expire(true),
            Math.max(0, Date.parse(data.expiresAt) - Date.now()),
          );
      } catch (e) {
        if (!controller.signal.aborted) fail(e);
      }
    }
    poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, owner, version]);
  function fail(e: unknown) {
    if (axios.isAxiosError(e) && e.response?.status === 404) expire(true);
    else warn(message(e));
  }
  async function download() {
    wait(true);
    try {
      const { data } = await api.get<Blob>(url + "/download", {
        responseType: "blob",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(data);
      link.download = "orders-" + id + ".csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (e) {
      fail(e);
    } finally {
      wait(false);
    }
  }
  return (
    <article className="panel line">
      <div className="mr-auto">
        <strong>Report #{id}</strong>
        {job && <p>{date(job.createdAt)} UTC</p>}
      </div>
      <span role="status">
        {expired
          ? "Expired or unavailable"
          : job?.status || (error ? "Unavailable" : "Checking...")}
      </span>
      {!expired && (
        <>
          {job?.status === "FAILED" && (
            <Notice
              error={
                job.errorCode === "REPORT_TOO_LARGE"
                  ? "Report too large. Narrow the filters."
                  : job.errorCode || "Generation failed."
              }
            />
          )}
          {job?.status === "COMPLETED" && (
            <>
              {job.recordCount} orders
              <Button disabled={busy} onClick={download}>
                Download CSV
              </Button>
            </>
          )}
          {error && (
            <>
              <Notice error={error} />
              <Button
                onClick={() => {
                  warn("");
                  retry(version + 1);
                }}
              >
                Retry
              </Button>
            </>
          )}
        </>
      )}
      <Button variant="ghost" disabled={busy} onClick={forget}>
        Forget
      </Button>
    </article>
  );
}

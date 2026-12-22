import { useState, useRef, type FormEvent } from "react";
import { api, message, roles, useFetch, type User } from "./api";
import { Feedback, Notice } from "./common";
import { Button } from "./ui/button";

type Mode =
  "Create user" | "Edit user" | "Reset password" | "Activate" | "Deactivate";
export default function Users({
  me,
  refresh,
}: {
  me: User;
  refresh: () => void;
}) {
  const [query, search] = useState(new URLSearchParams());
  const [mode, setMode] = useState<Mode>("Create user");
  const [user, select] = useState<User>();
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [success, notify] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const {
    data,
    error: failure,
    retry,
  } = useFetch<{
    data: User[];
    pagination: { page: number; total: number; totalPages: number };
  }>("/users?" + query);
  function open(action: Mode, u?: User) {
    setMode(action);
    select(u);
    warn("");
    notify("");
    dialog.current?.showModal();
  }
  function page(n: number) {
    const params = new URLSearchParams(query);
    params.set("page", String(n));
    search(params);
  }
  const status = mode === "Activate" || mode === "Deactivate",
    reset = mode === "Reset password";
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (
      values.password &&
      new TextEncoder().encode(String(values.password)).length > 72
    )
      return warn("Password exceeds 72 UTF-8 bytes.");
    if (
      user &&
      values.role &&
      values.role !== user.role &&
      !confirm("Change role and sign this user out?")
    )
      return;
    wait(true);
    warn("");
    try {
      if (!user) await api.post("/users", values);
      else
        await api.patch(
          "/users/" + user.id + (status ? "/status" : reset ? "/password" : ""),
          status ? { isActive: !user.isActive } : values,
        );
      dialog.current?.close();
      notify(user ? "Account updated." : "User created.");
      if (user?.id === me.id) refresh();
      else if (data?.data.length === 1 && data.pagination.page > 1)
        page(data.pagination.page - 1);
      else retry();
    } catch (e) {
      warn(message(e));
    } finally {
      wait(false);
    }
  }
  const options = roles.map((r) => <option key={r}>{r}</option>);
  const p = data?.pagination;
  return (
    <div className="grid gap-4">
      <header className="flex justify-between">
        <h1>Users</h1>
        <Button onClick={() => open("Create user")}>Create user</Button>
      </header>
      <form
        className="panel controls"
        onSubmit={(e) => {
          e.preventDefault();
          const params = new URLSearchParams();
          new FormData(e.currentTarget).forEach((v, k) => {
            if (String(v).trim()) params.set(k, String(v).trim());
          });
          search(params);
        }}
        onReset={() => search(new URLSearchParams())}
      >
        <label>
          Username
          <input
            name="username"
            maxLength={64}
            placeholder="Search usernames"
          />
        </label>
        <label>
          Role
          <select name="role">
            <option value="">All roles</option>
            {options}
          </select>
        </label>
        <label>
          Status
          <select name="isActive">
            <option value="">All accounts</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </label>
        <label>
          Sort by
          <select name="sortBy">
            {Object.entries({
              createdAt: "Created",
              username: "Username",
              fullName: "Full name",
              role: "Role",
              isActive: "Status",
              updatedAt: "Updated",
              id: "ID",
            }).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Direction
          <select name="sortOrder">
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </label>
        <Button type="reset" variant="ghost">
          Reset
        </Button>
        <Button>Search</Button>
      </form>
      {success && (
        <div role="status" className="success">
          {success}
        </div>
      )}
      {!data || !p ? (
        <Feedback error={failure} retry={retry} />
      ) : (
        <section className="panel divide-y divide-gray-200">
          {!data.data.length && <p className="p-6">No users found.</p>}
          {data.data.map((u) => (
            <article className="line" key={u.id}>
              <div className="mr-auto">
                <strong>
                  {u.username} #{u.id}
                </strong>
                <p>{u.fullName}</p>
              </div>
              <span>{u.role}</span>
              <span className="badge">
                {u.isActive ? "Active" : "Inactive"}
              </span>
              <Button variant="outline" onClick={() => open("Edit user", u)}>
                Edit
              </Button>
              <Button
                variant="outline"
                onClick={() => open("Reset password", u)}
              >
                Reset password
              </Button>
              <Button
                variant="outline"
                onClick={() => open(u.isActive ? "Deactivate" : "Activate", u)}
              >
                {u.isActive ? "Deactivate" : "Activate"}
              </Button>
            </article>
          ))}
          <footer className="line">
            <span className="mr-auto">{p.total} users</span>
            <Button
              variant="outline"
              disabled={p.page <= 1}
              onClick={() => page(p.page - 1)}
            >
              Previous
            </Button>{" "}
            Page {p.page} of {Math.max(1, p.totalPages)}{" "}
            <Button
              variant="outline"
              disabled={p.page >= p.totalPages}
              onClick={() => page(p.page + 1)}
            >
              Next
            </Button>
          </footer>
        </section>
      )}
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          dialog.current?.querySelector("form")?.reset();
        }}
        aria-labelledby="action"
      >
        <form className="grid gap-4" key={mode + user?.id} onSubmit={save}>
          <h2 id="action">
            {mode} {user?.username}
          </h2>
          {!status && !reset && (
            <>
              <label>
                Username
                <input
                  required
                  maxLength={64}
                  name="username"
                  defaultValue={user?.username}
                />
              </label>
              <label>
                Full name
                <input
                  required
                  maxLength={128}
                  name="fullName"
                  defaultValue={user?.fullName}
                />
              </label>
              <label>
                Role
                <select name="role" defaultValue={user?.role || "VIEWER"}>
                  {options}
                </select>
              </label>
            </>
          )}
          {(!user || reset) && (
            <label>
              New password
              <input
                type="password"
                name="password"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
              />
              At least 8 characters, up to 72 UTF-8 bytes.
            </label>
          )}
          {(reset || mode === "Deactivate") && (
            <p>This signs the user out of all sessions.</p>
          )}
          <Notice error={error} />
          <div className="decisions">
            <Button
              disabled={busy}
              type="button"
              variant="outline"
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </Button>
            <Button
              disabled={busy}
              variant={mode === "Deactivate" ? "destructive" : "default"}
            >
              {busy
                ? "Saving..."
                : mode === "Edit user"
                  ? "Save changes"
                  : mode}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

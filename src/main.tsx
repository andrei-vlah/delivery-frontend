import { createRoot } from "react-dom/client";
import { useState, useEffect, type FormEvent } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  useLocation,
} from "react-router-dom";
import {
  Eye,
  EyeOff,
  UserRound,
  LockKeyhole,
  ArrowRight,
  LogOut,
  ClipboardList,
  CirclePlus,
} from "lucide-react";
import { api, message } from "./api";
import { Brand, Notice } from "./common";
import { Button } from "./ui/button";
import Orders from "./Orders";
import { Create, Details } from "./Order";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./styles.css";

type Session = { token: string; expires: number; username: string };
function Login({
  expired,
  login,
}: {
  expired: boolean;
  login: (s: Session) => void;
}) {
  const [visible, toggle] = useState(false),
    [error, set] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      username = String(form.get("username")).trim(),
      password = String(form.get("password"));
    if (!username || !password) return set("Enter your username and password.");
    if (password.length > 72)
      return set("Password must be 72 characters or fewer.");
    wait(true);
    set("");
    try {
      const { data } = await api.post("/auth/login", { username, password });
      login({
        username,
        token: data.accessToken,
        expires: Date.now() + data.expiresIn * 1000,
      });
    } catch (e) {
      set(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="login">
      <section className="art">
        <Brand />
        <img src="/delivery.svg" alt="" />
        <div className="caption">Delivery Management System</div>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <form
          className="grid w-full max-w-sm gap-6"
          onSubmit={submit}
          noValidate
        >
          <header className="mb-2">
            <h1 className="text-4xl">Sign in</h1>
            <p className="mt-2 text-base">Access your delivery orders</p>
          </header>
          <div>
            <label htmlFor="username">Username</label>
            <div className="field">
              <UserRound />
              <input
                id="username"
                required
                name="username"
                data-testid="username"
                autoComplete="username"
                placeholder="Enter your username"
              />
            </div>
          </div>
          <div>
            <label htmlFor="password">Password</label>
            <div className="field">
              <LockKeyhole />
              <input
                id="password"
                required
                name="password"
                data-testid="password"
                autoComplete="current-password"
                type={visible ? "text" : "password"}
                placeholder="Enter your password"
              />
              <button
                type="button"
                data-testid="toggle-password"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => toggle(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>
          <Notice
            error={
              error ||
              (expired ? "Your session expired. Please sign in again." : "")
            }
          />
          <Button
            disabled={busy}
            className="h-12 mt-1 text-base"
            data-testid="login-submit"
          >
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight />
          </Button>
        </form>
      </section>
    </main>
  );
}
function App() {
  const [session, update] = useState<Session | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem("session") || "null");
    } catch {
      return null;
    }
  });
  const [expired, expire] = useState(false);
  const loc = useLocation();
  function change(s: Session | null, timeout = false) {
    if (s) {
      sessionStorage.setItem("session", JSON.stringify(s));
      api.defaults.headers.common.Authorization = "Bearer " + s.token;
    } else {
      sessionStorage.removeItem("session");
      delete api.defaults.headers.common.Authorization;
    }
    expire(timeout);
    update(s);
  }
  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(
      () => change(null, true),
      Math.max(0, session.expires - Date.now()),
    );
    const id = api.interceptors.response.use(undefined, (e) => {
      if (e.response?.status === 401) change(null, true);
      return Promise.reject(e);
    });
    return () => {
      clearTimeout(timer);
      api.interceptors.response.eject(id);
    };
  }, [session]);
  if (!session || session.expires <= Date.now())
    return loc.pathname === "/login" ? (
      <Login expired={expired} login={change} />
    ) : (
      <Navigate
        replace
        to="/login"
        state={{ from: loc.pathname + loc.search }}
      />
    );
  return (
    <div className="shell">
      <aside>
        <div className="bar">
          <Brand />
          <nav>
            <NavLink
              data-testid="nav-orders"
              to="/orders"
              end
              className={({ isActive }) =>
                isActive || /^\/orders\/\d+$/.test(loc.pathname) ? "active" : ""
              }
            >
              <ClipboardList />
              Orders
            </NavLink>
            <NavLink data-testid="nav-create" to="/orders/new">
              <CirclePlus />
              Create order
            </NavLink>
          </nav>
          <div className="account">
            <span data-testid="signed-in-user" className="truncate">
              {session.username}
            </span>
            <button
              aria-label="Log out"
              title="Log out"
              data-testid="logout"
              onClick={() => change(null)}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </aside>
      <main className="workspace">
        <Routes>
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/new" element={<Create />} />
          <Route path="/orders/:id" element={<Details key={loc.pathname} />} />
          <Route
            path="*"
            element={
              <Navigate
                replace
                to={
                  loc.pathname === "/login" &&
                  loc.state?.from?.startsWith("/orders")
                    ? loc.state.from
                    : "/orders"
                }
              />
            }
          />
        </Routes>
      </main>
    </div>
  );
}
try {
  const saved = JSON.parse(sessionStorage.getItem("session") || "null");
  if (saved?.expires > Date.now())
    api.defaults.headers.common.Authorization = "Bearer " + saved.token;
} catch {
  sessionStorage.removeItem("session");
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter useTransitions={false}>
    <App />
  </BrowserRouter>,
);

import axios from "axios";
import { useEffect, useState } from "react";
export const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.DEV
      ? "http://127.0.0.1:8787/api/v1"
      : "https://delivery-backend.andrei-vlah.workers.dev/api/v1"),
  timeout: 20000,
});
export const states = {
  CREATED: "Created",
  CONFIRMED: "Confirmed",
  IN_DELIVERY: "In delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
export type Status = keyof typeof states;
export interface Order {
  id: number;
  courierId: number | null;
  courierUsername: string | null;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  pickupAddress: string;
  deliveryAddress: string;
  description: string | null;
  amount: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  createdBy: number;
  createdByUsername: string;
  status: Status;
}
export function money(o: Order) {
  const digits = String(o.amount).padStart(3, "0");
  return (
    digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    "." +
    digits.slice(-2) +
    " " +
    o.currency
  );
}
export function date(s: string) {
  return new Date(s).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
export const phone = /^\+[1-9]\d{7,14}$/;
export function message(e: unknown) {
  return axios.isAxiosError(e)
    ? String(
        e.response?.data?.error?.message ||
          (e.response?.status === 403
            ? "You do not have access to this resource."
            : e.response?.status === 404
              ? "Resource not found."
              : e.response
                ? "Request failed (" + e.response.status + ")."
                : "Unable to reach the server. Please try again."),
      )
    : "Something went wrong. Please try again.";
}
export function useFetch<T>(url: string) {
  const [version, reload] = useState(0);
  const key = version + url;
  const [result, set] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    const c = new AbortController();
    api
      .get<T>(url, { signal: c.signal })
      .then((r) => {
        if (!c.signal.aborted) set({ key, data: r.data });
      })
      .catch((e) => {
        if (!c.signal.aborted) set({ key, error: message(e) });
      });
    return () => c.abort();
  }, [url, key]);
  return {
    ...(result?.key === key ? result : {}),
    retry: () => reload((v) => v + 1),
  };
}

export const roles = ["ADMIN", "MANAGER", "COURIER", "VIEWER"] as const;
export type User = {
  id: number;
  username: string;
  role: (typeof roles)[number];
  fullName: string;
  isActive: boolean;
};
export function canManage(role: User["role"]) {
  return role === "ADMIN" || role === "MANAGER";
}

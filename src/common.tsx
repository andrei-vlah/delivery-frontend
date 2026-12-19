import { states, type Status } from "./api";
import { Button } from "./ui/button";
export function Badge({ status, id }: { status: Status; id: string }) {
  return (
    <span className={"badge " + status} data-testid={id}>
      {states[status]}
    </span>
  );
}
export function Feedback({
  error,
  retry,
}: {
  error?: string;
  retry: () => void;
}) {
  return error ? (
    <div role="alert" data-testid="request-error">
      {error}{" "}
      <Button variant="outline" data-testid="retry" onClick={retry}>
        Retry
      </Button>
    </div>
  ) : (
    <p role="status" className="p-8 text-center" data-testid="loading">
      Loading orders…
    </p>
  );
}
export function Notice({ error }: { error: string }) {
  return error ? (
    <div role="alert" data-testid="form-error">
      {error}
    </div>
  ) : null;
}
export function Brand() {
  return (
    <div className="flex items-center gap-3 text-xl font-bold tracking-tight">
      <svg className="size-10" viewBox="0 0 40 40" aria-hidden>
        <rect width="40" height="40" rx="11" fill="#2365ef" />
        <path
          d="M20 7 32 14v13l-12 7-12-7V14Z M8 14l12 7 12-7 M20 21v13 M14 10.5l12 7v5"
          stroke="white"
          strokeWidth="2"
          fill="none"
          strokeLinejoin="round"
        />
      </svg>
      Delivery
    </div>
  );
}

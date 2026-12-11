const STATUS_CLASSES = {
  Active: "status-success",
  Paid: "status-success",
  Present: "status-success",
  "Pending payment": "status-warning",
  "Partial payment": "status-warning",
  Partial: "status-warning",
  Pending: "status-warning",
  "Not started": "status-neutral",
  Expired: "status-danger",
  Inactive: "status-danger",
};

export default function StatusLabel({ status }) {
  const cls = STATUS_CLASSES[status] || "status-neutral";
  return <span className={`status-label ${cls}`}>{status}</span>;
}

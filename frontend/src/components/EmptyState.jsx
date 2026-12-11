export default function EmptyState({ message = "No data available." }) {
  return (
    <div className="card" style={{ textAlign: "center", padding: "28px 16px" }}>
      <p style={{ margin: 0 }}>{message}</p>
    </div>
  );
}

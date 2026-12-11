export default function Loading({ message = "Loading..." }) {
  return (
    <div className="card" style={{ textAlign: "center", padding: "32px 16px" }}>
      <p style={{ margin: 0 }}>{message}</p>
    </div>
  );
}

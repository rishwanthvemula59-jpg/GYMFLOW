export default function Navbar({ title, user, onToggleMenu }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="menu-toggle"
          onClick={onToggleMenu}
          aria-label="Toggle navigation menu"
        >
          Menu
        </button>
        <span className="topbar-title">{title}</span>
      </div>
      <div className="topbar-user">
        <span>{user?.name}</span>
        <span className="status-label status-neutral">{user?.role}</span>
      </div>
    </header>
  );
}

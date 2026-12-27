import { ArrowRight, ChevronRight } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar.jsx';
import { dashboardLinks, profileLink } from '../constants/dashboardLinks.js';

export function DashboardLayout({ user, onLogout }) {
  return (
    <div className="dashboard-layout">
      <Navbar user={user} onLogout={onLogout} />
      <div className="dashboard-content">
        <Outlet />
      </div>
    </div>
  );
}

export function DashboardHome({ role, title, message }) {
  const [, primary, ...shortcuts] = dashboardLinks[role];
  return (
    <main>
      <section className="dashboard-welcome">
        <div className="welcome-copy">
          <h1>{title}</h1>
          <p role="status">{message}</p>
          <Link className="primary-action" to={primary.path}>
            {primary.label} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
      <h2 className="shortcuts-title">Quick links</h2>
      <div className="dashboard-shortcuts">
        {[...shortcuts, profileLink].map(({ path, label, icon: Icon }) => (
          <Link key={path} to={path}>
            <Icon size={22} aria-hidden="true" />
            {label}
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </main>
  );
}

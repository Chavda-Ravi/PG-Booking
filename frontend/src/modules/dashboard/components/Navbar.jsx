import { useEffect, useRef, useState } from 'react';
import { ChevronDown, House, LogOut, Menu, UserRound, X } from 'lucide-react';
import { Link, NavLink, useLocation, useMatch } from 'react-router-dom';
import { dashboardLinks, profileLink } from '../constants/dashboardLinks.js';

export function Avatar({ name }) {
  const names = name?.trim().split(/\s+/) ?? [];
  const first = names[0]?.[0] ?? '';
  const last = names.length > 1 ? names.at(-1)[0] : '';
  return (
    <span className="account-avatar" aria-hidden="true">
      {first ? (first + last).toUpperCase() : <UserRound size={20} />}
    </span>
  );
}

function NavigationLinks({ role, onSelect }) {
  return dashboardLinks[role].map(({ path, label, icon: Icon }) => (
    <NavLink key={path} end to={path || '.'} onClick={onSelect}>
      <Icon size={18} aria-hidden="true" />
      {label}
    </NavLink>
  ));
}

function AccountActions({ onSelect, onLogout }) {
  return (
    <div className="account-actions">
      <NavLink end to={profileLink.path} onClick={onSelect}>
        <UserRound size={18} aria-hidden="true" />{profileLink.label}
      </NavLink>
      <button type="button" onClick={() => { onSelect(); onLogout(); }}>
        <LogOut size={18} aria-hidden="true" />Logout
      </button>
    </div>
  );
}

function ProfileDropdown({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const account = useRef(null);
  const trigger = useRef(null);
  const profileActive = useMatch('/dashboard/:role/profile');
  const location = useLocation();
  useEffect(() => setOpen(false), [location]);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event) {
      if (!account.current.contains(event.target)) setOpen(false);
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current.focus();
      }
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const name = user.name?.trim();
  return (
    <div ref={account} className="account-menu">
      <button
        ref={trigger}
        type="button"
        className={profileActive ? 'account-trigger profile-active' : 'account-trigger'}
        aria-label={name ? `Account menu for ${name}` : 'Account menu'}
        aria-expanded={open}
        aria-controls={open ? 'account-options' : undefined}
        onClick={() => setOpen(!open)}
      >
        <Avatar name={name} />
        <span className="account-name">{name?.split(/\s+/)[0]}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="account-dropdown" id="account-options">
          <div className="account-summary">
            <strong>{name}</strong>
            <span>{user.email}</span>
          </div>
          <AccountActions onSelect={() => setOpen(false)} onLogout={onLogout} />
        </div>
      )}
    </div>
  );
}

function MobileMenu({ role, onLogout }) {
  const drawer = useRef(null);
  const location = useLocation();
  function closeDrawer() {
    if (drawer.current?.open) drawer.current.close();
  }
  useEffect(closeDrawer, [location]);
  useEffect(() => {
    const desktop = window.matchMedia?.('(min-width: 1160px)');
    desktop?.addEventListener('change', closeDrawer);
    return () => desktop?.removeEventListener('change', closeDrawer);
  }, []);

  return (
    <>
      <button
        className="open-navigation" type="button" aria-label="Open navigation"
        aria-haspopup="dialog" onClick={() => drawer.current.showModal()}
      >
        <Menu aria-hidden="true" />
      </button>
      <dialog
        ref={drawer} className="mobile-drawer" aria-label="Navigation"
        onClick={(event) => { if (event.target === event.currentTarget) closeDrawer(); }}
      >
        <div className="drawer-content">
          <div className="drawer-top">
            <strong>Menu</strong>
            <button type="button" aria-label="Close navigation" onClick={closeDrawer}>
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Mobile navigation">
            <NavigationLinks role={role} onSelect={closeDrawer} />
            <AccountActions onSelect={closeDrawer} onLogout={onLogout} />
          </nav>
        </div>
      </dialog>
    </>
  );
}

export function Navbar({ user, onLogout }) {
  return (
    <header className="dashboard-header">
      <div className="navbar">
        <Link to="." className="navbar-brand">
          <House size={32} strokeWidth={2.4} aria-hidden="true" />
          PG Booking
        </Link>
        <nav className="navbar-links" aria-label="Dashboard navigation">
          <NavigationLinks role={user.role} />
        </nav>
        <div className="navbar-controls">
          <ProfileDropdown user={user} onLogout={onLogout} />
          <MobileMenu role={user.role} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
}

import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { CreditCard, LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import api, { getErrorMessage } from '../services/api.js';
import Brand from './Brand.jsx';

export default function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const { user, atmSession, signOut } = useAuth();
  const navigate = useNavigate();

  async function endAtmSession() {
    setLogoutError('');
    try {
      await api.post('/atm/end-session');
      window.dispatchEvent(new Event('atm:session-ended'));
      navigate('/', { replace: true });
    } catch (error) {
      setLogoutError(getErrorMessage(error));
    }
  }

  async function logout() {
    const error = await signOut();
    const notice = error
      ? `Signed out on this device. ${getErrorMessage(error)}`
      : 'You have been signed out securely.';
    navigate('/login', { replace: true, state: { notice } });
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <Brand />
          <button className="icon-button mobile-menu-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={20} /></button>
        </div>
        <div className="sidebar-label">YOUR ACCOUNT</div>
        <nav className="side-nav" aria-label="Main navigation">
          <NavLink to="/" end onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={18} /><span>Overview</span>
          </NavLink>
          <NavLink to="/cards" onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <CreditCard size={18} /><span>My ATM card</span>
          </NavLink>
          {atmSession && (
            <NavLink to="/atm" onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <CreditCard size={18} /><span>ATM menu</span>
            </NavLink>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-pill"><span /> {atmSession ? 'ATM SESSION ACTIVE' : 'APPLICATION SESSION'}</div>
          {atmSession && <button className="nav-link" onClick={endAtmSession}><CreditCard size={18} /><span>End ATM session</span></button>}
          <button className="nav-link logout-link" onClick={logout}><LogOut size={18} /><span>Sign out</span></button>
          {logoutError && <p className="sidebar-error" role="alert">{logoutError}</p>}
          <div className="sidebar-footer">A smarter way to bank.<br /><span>Secure · Simple · Seamless</span></div>
        </div>
      </aside>
      {menuOpen && <button className="sidebar-scrim" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-open" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="secure-label"><span className="secure-dot" /> {atmSession ? 'SECURE ATM SESSION' : 'SECURE APPLICATION SESSION'}</div>
          <div className="profile-chip"><span className="avatar">{(user?.name || user?.username || 'A').slice(0, 1).toUpperCase()}</span><span>{user?.name || user?.username}</span></div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  );
}

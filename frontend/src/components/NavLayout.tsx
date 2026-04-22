import { NavLink, Outlet } from 'react-router-dom';
import styles from './NavLayout.module.css';

const links = [
  { to: '/', label: 'Import', end: true },
  { to: '/deals', label: 'Deals' },
  { to: '/market', label: 'Market summary' },
];

export function NavLayout() {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.brand}>Deal Intake Explorer</div>
        <nav className={styles.nav}>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `${styles.link} ${isActive ? styles.active : ''}`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

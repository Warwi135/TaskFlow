'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const navItems = [
  { href: '/', label: 'Overview', icon: '◫' },
  { href: '/projects', label: 'Projects', icon: '▦' },
  { href: '/tasks', label: 'Tasks', icon: '☷' },
];

function currentPage(pathname: string): { title: string; subtitle: string } {
  if (pathname.startsWith('/projects')) return { title: 'Projects', subtitle: 'Kelola semua pekerjaan dalam satu tempat.' };
  if (pathname.startsWith('/tasks')) return { title: 'Tasks', subtitle: 'Atur prioritas, tenggat, dan progres tugas.' };
  return { title: 'Overview', subtitle: 'Pantau progres dan hal penting yang perlu diselesaikan.' };
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const page = currentPage(pathname);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="TaskFlow home">
          <span className="brand-mark">T</span>
          <span>taskflow<span className="brand-period">.</span></span>
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={`nav-link${active ? ' active' : ''}`}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                {active && <span className="nav-indicator" />}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <span className="tip-kicker">SMALL STEPS, BIG WINS</span>
            <p>Progress happens one task at a time.</p>
            <span className="tip-spark">✳</span>
          </div>
          <div className="sidebar-user">
            <div className="avatar">TF</div>
            <div><strong>My workspace</strong><span>Personal account</span></div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <div className="breadcrumb">WORKSPACE <span>/</span> {page.title.toUpperCase()}</div>
            <h1>{page.title}</h1>
            <p>{page.subtitle}</p>
          </div>
          <div className="topbar-right">
            <span className="status-dot" />
            <span className="topbar-status">Workspace active</span>
            <div className="topbar-avatar">TF</div>
          </div>
        </header>
        <div className="page-content">{children}</div>
        <footer className="footer">TaskFlow <span>·</span> Stay focused on what matters.</footer>
      </main>
    </div>
  );
}

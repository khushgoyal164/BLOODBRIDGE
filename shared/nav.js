const LINKS = [
  { key: 'home', label: 'Home', href: '/index.html' },
  { key: 'register', label: 'Register donor', href: '/member-b-donor-alerts/register.html' },
  { key: 'donor-alerts', label: 'Donor alerts', href: '/member-b-donor-alerts/donor-alerts.html' },
  { key: 'request', label: 'Emergency request', href: '/member-c-hospital-dashboard/request.html' },
  { key: 'dashboard', label: 'Dashboard', href: '/member-c-hospital-dashboard/dashboard.html' },
];

/** Inserts the top navigation bar; the link matching activePage is bold. */
export function renderNav(activePage) {
  const nav = document.createElement('nav');
  for (const link of LINKS) {
    const a = document.createElement('a');
    a.href = link.href;
    a.textContent = link.label;
    if (link.key === activePage) a.style.fontWeight = 'bold';
    nav.appendChild(a);
  }
  document.body.prepend(nav);
}

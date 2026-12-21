// Member B: simulated donor phone inbox (Req 8.5, 8.7, 8.8).
import { renderNav } from '/shared/nav.js';
import { createStore } from '/member-a-database-matching/data-store.js';
import { formatPreview, respondToAlert } from '/member-b-donor-alerts/alerts.js';

const SAVED_MESSAGE =
  'Response saved. The blood bank must approve accepted donations on the dashboard.';

renderNav('donor-alerts');
const store = createStore();

const select = document.getElementById('donor-select');
const showAll = document.getElementById('show-all');
const message = document.getElementById('message');
const list = document.getElementById('alert-list');

let selectedId = null;

function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderSelect(state) {
  const withAlerts = new Set(state.alerts.map((a) => a.donorId));
  const donors = showAll.checked ? state.donors : state.donors.filter((d) => withAlerts.has(d.id));
  if (!selectedId || !donors.some((d) => d.id === selectedId)) {
    const unanswered = state.alerts.find((a) => a.response === null && donors.some((d) => d.id === a.donorId));
    selectedId = unanswered ? unanswered.donorId : donors[0]?.id ?? null;
  }
  select.replaceChildren();
  for (const d of donors) {
    const opt = el('option', `${d.id} - ${d.name} (${d.bloodGroup})`);
    opt.value = d.id;
    opt.selected = d.id === selectedId;
    select.appendChild(opt);
  }
}

function renderAlerts(state) {
  list.replaceChildren();
  const donor = state.donors.find((d) => d.id === selectedId);
  if (!donor) {
    list.appendChild(el('p', 'No donors with alerts yet.'));
    return;
  }
  const alerts = state.alerts
    .filter((a) => a.donorId === donor.id)
    .sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt));
  if (alerts.length === 0) {
    list.appendChild(el('p', 'No alerts for this donor.'));
    return;
  }
  for (const alert of alerts) {
    const request = state.requests.find((r) => r.id === alert.requestId);
    const card = el('section');
    card.appendChild(el('p', formatPreview(alert, donor, request)));
    card.appendChild(el('p', `Sent: ${new Date(alert.sentAt).toLocaleString()}`));
    card.appendChild(el('p', `Response: ${alert.response ?? 'No response yet'}`));
    card.appendChild(el('p', `Approved: ${alert.approved ? 'Yes' : 'No'}`));
    if (request?.status === 'Fulfilled') {
      card.appendChild(el('p', 'Request fulfilled. No response needed.'));
    } else {
      for (const response of ['Accept', 'Decline']) {
        const btn = el('button', response);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          try {
            respondToAlert(store, alert.id, response, new Date());
            message.textContent = SAVED_MESSAGE;
          } catch (err) {
            message.textContent = err.message;
          }
          render();
        });
        card.appendChild(btn);
      }
    }
    list.appendChild(card);
  }
}

function render() {
  const state = store.load();
  renderSelect(state);
  renderAlerts(state);
}

select.addEventListener('change', () => {
  selectedId = select.value;
  message.textContent = '';
  render();
});
showAll.addEventListener('change', () => {
  message.textContent = '';
  render();
});

render();

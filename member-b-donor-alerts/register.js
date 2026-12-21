// Donor registration page (Member B). Req 3.1–3.6.
import { renderNav } from '/shared/nav.js';
import { createStore } from '/member-a-database-matching/data-store.js';
import { BLOOD_GROUPS, COMPONENTS } from '/member-a-database-matching/blood-groups.js';
import { validateDonor } from '/member-b-donor-alerts/donor-validation.js';
import { checkAllComponents } from '/member-b-donor-alerts/deferral.js';

renderNav('register');
const store = createStore();

const form = document.getElementById('donor-form');
const result = document.getElementById('result');

const select = form.elements.bloodGroup;
for (const group of BLOOD_GROUPS) {
  const option = document.createElement('option');
  option.value = group;
  option.textContent = group;
  select.appendChild(option);
}

const formatDate = (iso) => (iso ? String(iso).slice(0, 10) : '');

function readForm() {
  const el = form.elements;
  return {
    name: el.name.value.trim(),
    phone: el.phone.value.trim(),
    city: el.city.value.trim(),
    dob: el.dob.value,
    weightKg: el.weightKg.value,
    hemoglobin: el.hemoglobin.value,
    bloodGroup: el.bloodGroup.value,
    lastRed: el.last_Red_Cells.value,
    lastPlatelets: el.last_Platelets.value,
    lastPlasma: el.last_Plasma.value,
    tattooDate: el.tattooDate.value,
    illness: el.illness.checked,
  };
}

function showErrors(errors) {
  for (const span of form.querySelectorAll('.error')) {
    span.textContent = errors[span.dataset.for] || '';
  }
}

function showResult(donor) {
  result.replaceChildren();
  const heading = document.createElement('h2');
  heading.textContent = `Registered as ${donor.id}`;
  result.appendChild(heading);

  const eligibility = checkAllComponents(donor, new Date());
  const list = document.createElement('ul');
  for (const component of COMPONENTS) {
    const r = eligibility[component];
    const item = document.createElement('li');
    const text = r.eligible
      ? 'Eligible'
      : r.reasons.map((x) => (x.until ? `${x.message} (until ${formatDate(x.until)})` : x.message)).join('; ');
    item.textContent = `${component}: ${text}`;
    list.appendChild(item);
  }
  result.appendChild(list);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const f = readForm();
  const { valid, errors } = validateDonor(f, store.load().donors);
  showErrors(errors);
  if (!valid) {
    result.replaceChildren();
    return;
  }
  const donor = store.addDonor({
    name: f.name,
    phone: f.phone,
    city: f.city,
    dob: f.dob,
    weightKg: Number(f.weightKg),
    hemoglobin: Number(f.hemoglobin),
    bloodGroup: f.bloodGroup,
    lastDonation: {
      Red_Cells: f.lastRed || null,
      Platelets: f.lastPlatelets || null,
      Plasma: f.lastPlasma || null,
    },
    tattooDate: f.tattooDate || null,
    illness: f.illness,
    createdAt: new Date().toISOString(),
  });
  showResult(donor);
  form.reset();
});

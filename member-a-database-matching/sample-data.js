// Member A: sample data used to seed the Data_Store (Req 2.1–2.3, 2.5).
// All dates are computed relative to `now`, so the demo always has fresh data
// (for example a platelet unit that expires within 24 hours).
// Medical rules are simplified for a demo and are not clinical guidance.

import { addDays, addHours } from '../shared/dates.js';
import { BLOOD_GROUPS, COMPONENTS } from './blood-groups.js';

const pad4 = (n) => String(n).padStart(4, '0');
const isoDate = (date) => date.toISOString().slice(0, 10);
const yearsAgo = (now, years) => isoDate(addDays(now, -Math.round(years * 365.25)));

const CITIES = ['Kampala', 'Entebbe', 'Jinja', 'Mukono'];

// One row per donor, in BLOOD_GROUPS order (3 per group).
// `extra` overrides defaults to create deferred cases.
// Deferred donors: D-0002 (platelets 3 d ago), D-0004 (low Hb), D-0007 (under 18),
// D-0010 (illness), D-0016 (weight < 50), D-0019 (tattoo 30 d ago),
// D-0022 (red cells 20 d ago). All others are eligible for every component.
const DONOR_ROWS = [
  // A+
  ['Amina Nakato', 28, {}],
  ['Brian Okello', 34, { lastDonation: { Platelets: 3 } }],
  ['Claire Namubiru', 41, {}],
  // A-
  ['David Ssemakula', 25, { hemoglobin: 11.8 }],
  ['Esther Achieng', 30, {}],
  ['Frank Mugisha', 47, {}],
  // B+
  ['Grace Nansubuga', 16, {}],
  ['Henry Wasswa', 38, {}],
  ['Irene Atim', 29, {}],
  // B-
  ['James Kato', 44, { illness: true }],
  ['Kevin Opio', 33, {}],
  ['Lydia Namara', 27, {}],
  // AB+
  ['Moses Lubega', 52, {}],
  ['Naomi Akello', 23, {}],
  ['Oscar Tumusiime', 36, {}],
  // AB-
  ['Patience Auma', 31, { weightKg: 45 }],
  ['Quentin Byaruhanga', 40, {}],
  ['Rita Nalwoga', 26, {}],
  // O+
  ['Samuel Ochieng', 35, { tattooDays: 30 }],
  ['Teddy Nabirye', 22, {}],
  ['Umar Kizito', 45, {}],
  // O-
  ['Violet Apio', 39, { lastDonation: { Red_Cells: 20 } }],
  ['Walter Mwesigwa', 32, {}],
  ['Yvonne Nakimuli', 24, {}],
];

function buildDonors(now) {
  return DONOR_ROWS.map(([name, age, extra], i) => {
    const n = i + 1;
    // Eligible donors get an old red cell donation (well past the 56-day interval).
    const daysAgo = { Red_Cells: n % 3 === 0 ? 120 + n : null, Platelets: null, Plasma: null, ...extra.lastDonation };
    const lastDonation = {};
    for (const c of COMPONENTS) {
      lastDonation[c] = daysAgo[c] == null ? null : isoDate(addDays(now, -daysAgo[c]));
    }
    return {
      id: `D-${pad4(n)}`,
      name,
      phone: `070000${pad4(n)}`,
      city: CITIES[i % CITIES.length],
      dob: yearsAgo(now, age + 0.5),
      weightKg: extra.weightKg ?? 55 + (n % 5) * 5,
      hemoglobin: extra.hemoglobin ?? 13 + (n % 4) * 0.4,
      bloodGroup: BLOOD_GROUPS[Math.floor(i / 3)],
      lastDonation,
      tattooDate: extra.tattooDays ? isoDate(addDays(now, -extra.tattooDays)) : null,
      illness: extra.illness ?? false,
      createdAt: addDays(now, -30 + n).toISOString(),
    };
  });
}

// Normal unit counts per component, with a few shortages (count < 3).
const DEFAULT_COUNTS = { Red_Cells: 4, Platelets: 3, Plasma: 3 };
const SHORTAGES = {
  'O-': { Red_Cells: 2 },
  'AB-': { Red_Cells: 1, Platelets: 1 },
  'B-': { Plasma: 2 },
};

function buildInventory(now) {
  const units = [];
  const add = (component, bloodGroup, collectedAt) => {
    units.push({ id: `U-${pad4(units.length + 1)}`, component, bloodGroup, collectedAt: collectedAt.toISOString() });
  };

  for (const group of BLOOD_GROUPS) {
    for (const component of COMPONENTS) {
      const count = SHORTAGES[group]?.[component] ?? DEFAULT_COUNTS[component];
      for (let k = 0; k < count; k++) {
        if (component === 'Red_Cells') add(component, group, addDays(now, -(2 + k * 7)));
        else if (component === 'Platelets') add(component, group, addHours(now, -(10 + k * 12)));
        else add(component, group, addDays(now, -(10 + k * 40)));
      }
    }
  }

  // Platelet units for the expiry countdown demo (shelf life 120 h).
  add('Platelets', 'A+', addHours(now, -108)); // about 12 h left (Warning)
  add('Platelets', 'O-', addHours(now, -60));  // about 60 h left
  add('Platelets', 'B+', addHours(now, -130)); // expired 10 h ago
  return units;
}

function buildRequests(now) {
  return [
    {
      id: 'R-0001', hospital: 'City Hospital', patientGroup: 'A+', component: 'Red_Cells',
      units: 2, urgency: 'Critical', phone: '0414000001', status: 'Open',
      createdAt: addHours(now, -1).toISOString(),
    },
    {
      id: 'R-0002', hospital: 'Mulago Hospital', patientGroup: 'O-', component: 'Platelets',
      units: 1, urgency: 'Urgent', phone: '0414000002', status: 'Open',
      createdAt: addHours(now, -2).toISOString(),
    },
    {
      id: 'R-0003', hospital: 'Nsambya Hospital', patientGroup: 'B+', component: 'Plasma',
      units: 1, urgency: 'Routine', phone: '0414000003', status: 'Open',
      createdAt: addHours(now, -3).toISOString(),
    },
  ];
}

// D-0001 (A+) was alerted 10 h ago, so the 72 h cooldown skips them when
// alerting R-0001. The alert is for R-0002 (O- platelets), which every
// donor group can give to, so the record is consistent with the matching rules.
function buildAlerts(now) {
  return [
    {
      id: 'AL-0001', donorId: 'D-0001', requestId: 'R-0002', component: 'Platelets',
      hospital: 'Mulago Hospital', sentAt: addHours(now, -10).toISOString(),
      response: null, respondedAt: null, approved: false,
    },
  ];
}

/**
 * Build the sample State used to seed and reset the Data_Store.
 * @param {Date} [now]
 * @returns {{ donors: object[], requests: object[], inventory: object[], alerts: object[] }}
 */
export function buildSampleData(now = new Date()) {
  return {
    donors: buildDonors(now),
    requests: buildRequests(now),
    inventory: buildInventory(now),
    alerts: buildAlerts(now),
  };
}

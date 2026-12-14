// ==========================================
// SETTINGS
// RSVP_URL: Apps Script Web app URL (იხ. RSVP-SETUP.md)
// ==========================================

const RSVP_URL = 'PASTE_APPS_SCRIPT_URL_HERE';

// how many children one invitation may bring (shown in the form and enforced by the counter)
const MAX_KIDS = 2;

const EVENT_START = '2027-07-18T15:00:00+04:00';


// ==========================================
// ENVELOPE
// ==========================================

const intro = document.getElementById('intro');

intro.addEventListener('click', () => {
  if (intro.classList.contains('opening')) return;

  intro.classList.add('opening');
  setSound(window.NikoMusic.play());
  setTimeout(() => document.body.classList.add('opened'), 850);
  document.body.classList.remove('locked');
  window.scrollTo(0, 0);

  setTimeout(() => intro.remove(), 1800);
}, { once: true });


// ==========================================
// SOUND BUTTON
// ==========================================

const soundBtn = document.getElementById('sound');

function setSound(on) {
  soundBtn.classList.toggle('on', on);
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.setAttribute('aria-label', on ? 'მუსიკის გამორთვა' : 'მუსიკის ჩართვა');
}

soundBtn.addEventListener('click', () => {
  if (window.NikoMusic.playing) {
    window.NikoMusic.pause();
    setSound(false);
  } else {
    setSound(window.NikoMusic.play());
  }
});


// ==========================================
// REVEAL + PAGER
// ==========================================

const sections = [...document.querySelectorAll('.sec')];
const dots = [...document.querySelectorAll('.pager a')];

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;

    entry.target.classList.add('in-view');

    const index = sections.indexOf(entry.target);
    dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
  });
}, { threshold: 0.45 });

sections.forEach((section) => observer.observe(section));


// ==========================================
// COUNTDOWN
// ==========================================

const target = new Date(EVENT_START).getTime();
const cd = {
  days: document.getElementById('cdDays'),
  hours: document.getElementById('cdHours'),
  minutes: document.getElementById('cdMinutes'),
  seconds: document.getElementById('cdSeconds')
};

const pad = (n) => String(n).padStart(2, '0');

function tick() {
  const left = Math.max(0, target - Date.now());
  const s = Math.floor(left / 1000);

  cd.days.textContent = pad(Math.floor(s / 86400));
  cd.hours.textContent = pad(Math.floor(s / 3600) % 24);
  cd.minutes.textContent = pad(Math.floor(s / 60) % 60);
  cd.seconds.textContent = pad(s % 60);
}

tick();
setInterval(tick, 1000);


// ==========================================
// RSVP
// ==========================================

const form = document.getElementById('rsvpForm');
const statusEl = document.getElementById('formStatus');
const party = document.getElementById('party');

// counters (adults / kids); the kids limit comes from MAX_KIDS
const counters = {};

document.querySelectorAll('.max-kids').forEach((el) => { el.textContent = MAX_KIDS; });

form.querySelectorAll('.counter-ctrl').forEach((ctrl) => {
  const output = ctrl.querySelector('output');
  const min = Number(ctrl.dataset.min);
  const max = ctrl.dataset.counter === 'kids' ? MAX_KIDS : Number(ctrl.dataset.max);
  const [minus, plus] = ctrl.querySelectorAll('button');

  const set = (value) => {
    const v = Math.min(max, Math.max(min, value));
    output.textContent = v;
    minus.disabled = v <= min;
    plus.disabled = v >= max;
    counters[ctrl.dataset.counter] = v;
  };

  minus.addEventListener('click', () => set(counters[ctrl.dataset.counter] - 1));
  plus.addEventListener('click', () => set(counters[ctrl.dataset.counter] + 1));
  ctrl.reset = () => set(min);
  ctrl.reset();
});

const resetCounters = () => form.querySelectorAll('.counter-ctrl').forEach((ctrl) => ctrl.reset());

form.querySelectorAll('input[name="attendance"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    party.hidden = !(radio.checked && radio.value === 'yes');
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const button = form.querySelector('.submit');
  const nameInput = document.getElementById('name');
  const name = nameInput.value.trim();
  const attendance = form.querySelector('input[name="attendance"]:checked');

  statusEl.textContent = '';

  if (!name) {
    statusEl.textContent = 'გთხოვთ, მიუთითოთ სახელი და გვარი.';
    nameInput.focus();
    return;
  }

  if (!attendance) {
    statusEl.textContent = 'გთხოვთ, მონიშნოთ პასუხი.';
    return;
  }

  if (RSVP_URL.startsWith('PASTE_')) {
    statusEl.textContent = 'RSVP ჯერ არ არის დაკავშირებული Google Sheet-თან.';
    return;
  }

  const coming = attendance.value === 'yes';
  const adults = coming ? counters.adults : 0;
  const kids = coming ? counters.kids : 0;

  const original = button.textContent;
  button.disabled = true;
  button.textContent = 'იგზავნება...';

  try {
    // text/plain keeps this a simple request, so Apps Script accepts it without a CORS preflight
    await fetch(RSVP_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ name, attendance: attendance.value, adults, kids })
    });

    button.classList.add('done');
    button.textContent = 'მადლობა ♡';
    statusEl.textContent = coming ? 'გელოდებით 18 ივლისს!' : 'მადლობა, რომ შეგვატყობინეთ.';

    form.reset();
    resetCounters();
    party.hidden = true;
  } catch (error) {
    console.error('RSVP error:', error);
    button.disabled = false;
    button.textContent = original;
    statusEl.textContent = 'დაფიქსირდა შეცდომა. გთხოვთ, სცადოთ თავიდან.';
  }
});

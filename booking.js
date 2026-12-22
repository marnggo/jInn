// Price in yen for a stay, or null when the dates or guest count do not work.
function quote({ arrive, leave, guests, rate, sleeps }) {
  const nights = Math.round((Date.parse(leave) - Date.parse(arrive)) / 864e5);
  if (!(nights > 0) || guests < 1 || guests > sleeps) return null;
  return { nights, total: rate * guests * nights };
}

if (typeof module !== 'undefined') module.exports = { quote };
else {
  const form = document.querySelector('.book'), { arrive, leave, room, guests, total } = form.elements, done = form.querySelector('.done');
  const iso = (from, add) => { const d = new Date(from + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + add); return d.toISOString().slice(0, 10); };
  const n = new Date(), today = new Date(n - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  arrive.min = today; arrive.value = iso(today, 14); leave.value = iso(today, 15);

  const update = () => {
    const { rate, sleeps } = room.selectedOptions[0].dataset, people = Math.min(guests.value, sleeps);
    guests.replaceChildren(...Array.from({ length: sleeps }, (_, i) => new Option(i ? `${i + 1} people` : '1 person', i + 1)));
    guests.value = people;
    if (arrive.value) { leave.min = iso(arrive.value, 1); if (leave.value < leave.min) leave.value = leave.min; }
    const q = quote({ arrive: arrive.value, leave: leave.value, guests: people, rate: +rate, sleeps: +sleeps });
    if (q) total.innerHTML = `<b>¥${q.total.toLocaleString('en')}</b>${q.nights} night${q.nights > 1 ? 's' : ''} with dinner and breakfast`;
    else total.textContent = 'Choose your dates to see the price';
    done.textContent = '';
  };
  form.addEventListener('change', update);
  form.addEventListener('submit', e => {
    e.preventDefault();
    done.textContent = 'Koigiri is a made-up inn, so nothing was booked. Your confirmation would appear here.';
    form.dispatchEvent(new CustomEvent('booked'));
  });
  document.querySelectorAll('[data-room]').forEach(a => a.addEventListener('click', () => { room.value = a.dataset.room; update(); }));
  update();
}

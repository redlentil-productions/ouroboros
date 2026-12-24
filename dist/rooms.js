/* Talks to api.php. Each seat in a room has a random token that the server hands out on joining. */
window.Rooms = {
  call(action, body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 4000);
    return fetch('api.php?a=' + action, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), cache: 'no-store', signal: stop.signal})
      .then(r => r.json())
      .then(j => { if (j.error) throw Object.assign(new Error(j.error), {code: j.error}); return j; })
      .finally(() => clearTimeout(timer));
  },
  as(seat, action, extra) { return this.call(action, {room: seat.room, token: seat.token, ...extra}); },
  leave(seat) { try { navigator.sendBeacon('api.php?a=leave', JSON.stringify({room: seat.room, token: seat.token})); } catch {} }
};

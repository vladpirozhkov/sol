const icons = {
  compare:'<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16m6-16v16"/>',
  reset:'<path d="M3.8 10a8.4 8.4 0 1 1 1.4 7.5M3.6 4.6V10h5.6"/>',
  sun:'<circle cx="12" cy="12" r="4.6"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5m0-15.6-1.5 1.5M5.7 18.3l-1.5 1.5"/>',
  wave:'<path d="M2 7q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 17q2.5-3 5 0t5 0 5 0 5 0"/>',
  moon:'<path d="M20.9 14.5a9.4 9.4 0 1 1-11-11.8 8.7 8.7 0 0 0 11 11.8Z"/><path d="M17.5 2.5v6m-3-3h6"/>',
  home:'<path d="M3 10.6q0-1.7 1.4-2.8l5.8-4.6a3 3 0 0 1 3.6 0l5.8 4.6q1.4 1.1 1.4 2.8v7A3.4 3.4 0 0 1 17.6 21H15v-5a3 3 0 0 0-6 0v5H6.4A3.4 3.4 0 0 1 3 17.6Z"/>',
  cards:'<rect x="8" y="4" width="12.5" height="16.5" rx="2.5" transform="rotate(12 14 12)"/><path d="m11 3-7 1a2.5 2.5 0 0 0-2 3l2 12a2.5 2.5 0 0 0 3 2l7-1.2"/>',
  book:'<path d="M12 6C9 3.8 5 3.5 2 4.6v14.2C6 17.8 9 18 12 20c3-2 6-2.2 10-1.2V4.6C18 3.5 15 3.8 12 6Zm0 0v14"/>',
  chart:'<rect x="3" y="12" width="4" height="9" rx="1.5"/><rect x="10" y="7" width="4" height="14" rx="1.5"/><rect x="17" y="3" width="4" height="18" rx="1.5"/>',
  repeat:'<path d="M5.2 8a7.6 7.6 0 0 1 13-1.7l2.4 3M21 4v5.8h-5.6M18.8 16a7.6 7.6 0 0 1-13 1.7l-2.4-3M3 20v-5.8h5.6"/>',
  back:'<path d="m14.5 5-7 7 7 7"/>',
  next:'<path d="m9 6 6 6-6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m4 12 5 5 11-11" stroke-width="2.7"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  flip:'<path d="M7 6V3.8h10V8M7 16v4.3h10V18M18 10c5.5 2.8 3.9 5.5-6 5.5-12 0-12.2-6.7 0-6.7m-2-2.6 3 2.6-3 2.8"/>',
  play:'<path fill="currentColor" stroke="none" d="M6 4.5q0-2.7 2.2-1.4L20 10.5q2 1.5 0 3L8.2 21q-2.2 1.2-2.2-1.5Z"/>',
  bulb:'<path d="M9 17c0-4-4-4.3-4-9a7 7 0 0 1 14 0c0 4.7-4 5-4 9ZM10 21h4"/>',
  test:'<rect x="4" y="3.5" width="16" height="18" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1" fill="currentColor"/><path d="m8 13 2.5 2.5L16 10"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  fire:'<g stroke="none"><path fill="#ff6b34" d="M10 1C11.8 6 3 9 3 15a9 9 0 0 0 18 0c0-4-2-6.2-3.8-8a6.4 6.4 0 0 1-1.8 4Q16.5 4 10 1Z"/><path fill="#ffcb32" d="M12.9 10c.6 3.7 3.5 4.6 3.5 8.1a4.4 4.4 0 0 1-8.8 0c0-2.8 3.2-4.3 5.3-8.1Z"/></g>',
  bolt:'<path fill="#ffbf12" stroke="#f6a500" stroke-width="1" d="m12.7 1-10 13.3h7L8.5 23l12.8-15h-7.7l2-7Z"/>',
  star:'<path fill="#ffca26" stroke="#f5a60d" stroke-width="1.2" d="M10.5 2.7a1.7 1.7 0 0 1 3 0l2.2 4.6 5.1.8q3 .5 1 2.8l-3.7 3.7.9 5.1q.4 2.9-2.1 1.6L12 18.9l-4.9 2.4q-2.5 1.3-2.1-1.6l.9-5.1-3.7-3.7q-2-2.3 1-2.8l5.1-.8Z"/>',
  adjust:'<path d="M3 6h10m4 0h4M3 18h4m4 0h10M3 12h4m4 0h10"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  gear:'<path d="M2 7h4m4 0h12M2 17h12m4 0h4"/><circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>',
  trophy:'<path d="M6 3h12v7a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 16v5m-4 0h8"/>'
}
function ico(id,n=22){return '<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[id]+'</svg>'}
const marks = [
  '<path fill="#ff701f" d="m18 0 3.7 5.6 6-2.6.2 6.6 6.6.9-3.2 5.8 4.7 4.6-6.1 2.7 1.2 6.6-6.6-1-2.1 6.1-5-4.4-4.9 4.4-2-6.1-6.6 1 1.4-6.6L0 21l4.6-4.7-3.1-5.8 6.6-.9.2-6.6 6 2.6Z"/><circle cx="18" cy="18" r="10" fill="#ffce32"/><path stroke="#492819" stroke-width="2" stroke-linecap="round" d="M14 15v2m8-2v2m-8 3q4 5 8 0" fill="none"/>',
];
Object.assign(icons,{
 dict:'<path d="M6 3h14v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM3 18a3 3 0 0 1 3-3h14M9 12l2.5-6h1l2.5 6M10 10h4"/>',
 plus:'<path d="M12 4v16M4 12h16" stroke-width="2.6"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 6 6"/>',
 pencil:'<path d="m16 4 4 4m-17 13 5-1L21 7q1.3-1.4-1.3-3.7T16 2.9L3.8 16Z"/>',
 bin:'<path d="M3 6h18M5 6l1 14a2 2 0 0 0 2 1.7h8a2 2 0 0 0 2-1.7l1-14M9 6V3h6v3m-5 5v6m4-6v6"/>',
 shuffle:'<path d="M3 6h2c6 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-6c1.5-1.5 2.5-2 4-2h3m-3-3 3 3-3 3"/>',
 loop:'<path d="M12 12C8.5 6.5 7.5 6 5.5 6c-6 0-5.8 12 0 12 2 0 3-.8 6.5-6S16.5 6 18.5 6c5.8 0 6 12 0 12-2 0-3-.8-6.5-6Z"/>',
 talk:'<path d="M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-6 4v-4H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM7 9h10M7 13h6"/>',
 keyboard:'<rect x="1" y="5" width="22" height="14" rx="3"/><path d="M5 9h.2M9.5 9h.2M14 9h.2M18.5 9h.2M5 12h.2M9.5 12h.2M14 12h.2M18.5 12h.2M8 15.5h8"/>'
})
function logo(){return '<svg aria-hidden="true" width="40" height="40" viewBox="0 0 36 36">'+marks[0]+'</svg>Sol'}
function sticker(kind){
 const body={
 book:'<path fill="#3cb791" d="M7 22Q28 15 48 24q21-9 41-2v54q-19-3-40 5Q29 73 7 76Z"/><path fill="#fffef5" d="M12 16q22-4 36 5 12-9 36-5v52q-19-2-36 6-14-8-36-6Z"/><path d="M48 21v53M17 69q13 1 23 6m35-5q-12 1-19 5"/><path d="M20 30q10-1 20 3M20 39q10-1 20 3M20 48q10-1 15 2M57 32q9-3 20-2m-20 11q8-2 20-2M57 50q6-2 15-2" stroke="#65b9a4" stroke-width="3"/><path fill="#fd8149" d="M63 15q6-2 12-1v15l-6-4-6 6Z"/>',
 talk:'<path fill="#ff9d74" d="M37 33h38q13 0 13 12v17q0 10-12 11v11L61 73H37q-11 0-11-11V44q0-11 11-11Z"/><path fill="#fffdfa" d="M19 13h40q12 0 12 12v21q0 11-12 11H36L20 69l1-12Q7 57 7 45V25q0-12 12-12Z"/><g fill="#553325" stroke="none"><circle cx="24" cy="35" r="4.5"/><circle cx="39" cy="35" r="4.5"/><circle cx="54" cy="35" r="4.5"/></g><path stroke-width="4" d="M81 17l5-6M80 24l9-1"/>',
 loop:'<g transform="rotate(-13 44 49)"><rect x="14" y="14" width="50" height="65" rx="9" fill="#9973e9"/></g><g transform="rotate(12 54 48)"><rect x="31" y="16" width="49" height="66" rx="8" fill="#f8f5ff"/><path d="M37 23h4m29 52h4" stroke="#8463e1"/><path d="M56 50c-6-9-7-10-11-10-8 0-8 19 0 19 4 0 6-3 11-9 6-8 7-10 10-10 9 0 9 19 0 19-3 0-5-2-10-9Z" stroke="#8254d4" stroke-width="4.5"/></g><path fill="#ffcb28" d="m21 49 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"/>',
 target:'<circle cx="46" cy="52" r="35" fill="#ff8451"/><circle cx="46" cy="52" r="25" fill="#fff7df"/><circle cx="46" cy="52" r="14" fill="#ff8561"/><path d="m46 52 31-32" stroke-width="5"/><path fill="#51c9a3" d="M64 34 62 21 78 5l2 12 11 2-15 16Z"/>'
 }[kind];
 return '<svg viewBox="0 0 96 96" fill="none" stroke="#442b21" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" class="sticker '+kind+'">'+body+'</svg>'
}

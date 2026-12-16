const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STAT_KEYS = [['kill','Kill',0],['ace','Ace',0],['block','Block',0],['dig','Dig',0],['error','Error',1]];

let state = {players:[], lineup:[null,null,null,null,null,null], rot:0, stats:{}, history:[], board:{}, strokes:[], ratings:{}};
try { const s = JSON.parse(localStorage.getItem('courtside')); if (s) state = Object.assign(state, s); } catch(e){}
const save = () => { try { localStorage.setItem('courtside', JSON.stringify(state)); } catch(e){} };
const player = id => state.players.find(p => p.id === id);

/* ---------- Tabs ---------- */
const TABS = [['roster','Roster'],['lineup','Lineup'],['stats','Stats'],['drills','Drills'],['board','Whiteboard']];
function showTab(id){
  TABS.forEach(([t]) => $('#'+t).hidden = t !== id);
  document.querySelectorAll('#tabs button[data-t]').forEach(b => b.setAttribute('aria-current', b.dataset.t === id ? 'page' : 'false'));
  if (id==='lineup') renderLineup();
  if (id==='stats') renderStats();
  if (id==='board') renderBoard();
}
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.t) showTab(b.dataset.t);
  if (b.dataset.g){
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open);
    $('#sub-'+b.dataset.g).hidden = !open;
  }
});

/* ---------- Roster ---------- */
const POSITIONS = ['Outside hitter','Middle blocker','Setter','Opposite','Libero','Defensive specialist'];
let editId = null;
function renderRoster(){
  const el = $('#rosterList');
  if (!state.players.length){ el.innerHTML = '<p class="empty">No players yet. Add your first player above.</p>'; return; }
  const sorted = [...state.players].sort((a,b) => (a.num??999)-(b.num??999));
  el.innerHTML = '<table><tr><th>#</th><th>Name</th><th>Position</th><th></th></tr>' + sorted.map(p => p.id === editId
    ? `<tr><td><input data-f="num" type="number" min="0" max="99" value="${esc(p.num ?? '')}" style="width:70px" aria-label="Number"></td>
       <td><input data-f="name" value="${esc(p.name)}" aria-label="Name"></td>
       <td><select data-f="pos" aria-label="Position">${POSITIONS.map(o => `<option ${o===p.pos?'selected':''}>${o}</option>`).join('')}</select></td>
       <td><div class="row" style="flex-wrap:nowrap"><button class="btn" data-save="${p.id}">Save</button><button class="btn alt" data-cancel="1">Cancel</button></div></td></tr>`
    : `<tr><td>${esc(p.num ?? '')}</td><td>${esc(p.name)}</td><td>${esc(p.pos)}</td>
       <td><div class="row" style="flex-wrap:nowrap"><button class="btn alt" data-edit="${p.id}">Edit</button><button class="btn del" data-del="${p.id}">Remove</button></div></td></tr>`
  ).join('') + '</table>';
  if (editId) el.querySelector('[data-f=name]').focus();
}
$('#addPlayer').onclick = () => {
  const name = $('#pName').value.trim();
  if (!name){ $('#pName').focus(); return; }
  const n = $('#pNum').value;
  state.players.push({id:'p'+Date.now(), name, num: n === '' ? null : +n, pos: $('#pPos').value});
  $('#pName').value = ''; $('#pNum').value = '';
  save(); renderRoster(); $('#pName').focus();
};
function saveEdit(id, row){
  const name = row.querySelector('[data-f=name]').value.trim();
  if (!name){ row.querySelector('[data-f=name]').focus(); return; }
  const n = row.querySelector('[data-f=num]').value;
  const p = player(id);
  p.name = name; p.num = n === '' ? null : +n; p.pos = row.querySelector('[data-f=pos]').value;
  editId = null; save(); renderRoster();
}
$('#rosterList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.edit){ editId = d.edit; renderRoster(); }
  else if (d.cancel){ editId = null; renderRoster(); }
  else if (d.save){ saveEdit(d.save, b.closest('tr')); }
  else if (d.del){
    const id = d.del;
    state.players = state.players.filter(p => p.id !== id);
    state.lineup = state.lineup.map(x => x === id ? null : x);
    delete state.stats[id]; delete state.board[id]; Object.values(state.ratings).forEach(r => delete r[id]);
    if (editId === id) editId = null;
    save(); renderRoster();
  }
});
$('#rosterList').addEventListener('keydown', e => {
  const row = e.target.closest('tr');
  if (!row || !editId) return;
  if (e.key === 'Enter' && e.target.tagName === 'INPUT'){ e.preventDefault(); saveEdit(editId, row); }
  if (e.key === 'Escape'){ editId = null; renderRoster(); }
});

/* ---------- Lineup ---------- */
// Slots are indexed 0-5 for positions 1-6. Court shows front row 4,3,2 and back row 5,6,1.
const ORDER = [3,2,1,4,5,0];
function renderLineup(){
  $('#lineupHint').textContent = state.players.length ? 'Pick a player for each position.' : 'Add players on the Roster tab first.';
  const opts = id => '<option value="">Empty</option>' + state.players.map(p => `<option value="${p.id}" ${p.id===id?'selected':''}>${esc(p.num!=null?'#'+p.num+' ':'')}${esc(p.name)}</option>`).join('');
  $('#court').innerHTML = ORDER.map(i => `<div class="slot ${i===0?'server':''}"><b>Position ${i+1}</b><div class="ldot">${state.lineup[i] && player(state.lineup[i]) ? dotHTML(player(state.lineup[i])) : '<span class="circ none"></span>'}</div><select data-slot="${i}" aria-label="Position ${i+1}">${opts(state.lineup[i])}</select></div>`).join('');
  $('#rotNum').textContent = state.rot + 1;
}
$('#court').addEventListener('change', e => {
  if (e.target.dataset.slot === undefined) return;
  const v = e.target.value || null;
  if (v) state.lineup = state.lineup.map(x => x === v ? null : x);
  state.lineup[+e.target.dataset.slot] = v;
  save(); renderLineup();
});
$('#rotate').onclick = () => {
  const o = state.lineup;
  state.lineup = [o[1],o[2],o[3],o[4],o[5],o[0]];
  state.rot = (state.rot + 1) % 6;
  save(); renderLineup();
};
$('#clearLineup').onclick = () => { state.lineup = [null,null,null,null,null,null]; state.rot = 0; save(); renderLineup(); };

/* ---------- Stats ---------- */
const getStat = (id,k) => (state.stats[id] && state.stats[id][k]) || 0;
function renderStats(){
  const el = $('#statList');
  if (!state.players.length){ el.innerHTML = '<p class="empty">Add players on the Roster tab to start tracking.</p>'; $('#statTotals').innerHTML=''; return; }
  el.innerHTML = state.players.map(p => `<div style="margin-bottom:14px"><b>${esc(p.num!=null?'#'+p.num+' ':'')}${esc(p.name)}</b>
    <div class="stat-btns">${STAT_KEYS.map(([k,l,neg]) => `<button class="${neg?'neg':''}" data-p="${p.id}" data-k="${k}">${l}<span>${getStat(p.id,k)}</span></button>`).join('')}</div></div>`).join('');
  $('#statTotals').innerHTML = '<table><tr><th>Player</th>' + STAT_KEYS.map(k => `<th>${k[1]}</th>`).join('') + '</tr>' +
    state.players.map(p => `<tr><td>${esc(p.name)}</td>${STAT_KEYS.map(([k]) => `<td>${getStat(p.id,k)}</td>`).join('')}</tr>`).join('') + '</table>';
}
$('#statList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const {p,k} = b.dataset;
  (state.stats[p] = state.stats[p] || {})[k] = getStat(p,k) + 1;
  state.history.push([p,k]); save(); renderStats();
});
$('#undoStat').onclick = () => {
  const last = state.history.pop(); if (!last) return;
  state.stats[last[0]][last[1]]--; save(); renderStats();
};
let resetTimer = null;
function disarmReset(){ clearTimeout(resetTimer); resetTimer = null; $('#resetStats').textContent = 'Reset all'; }
$('#resetStats').onclick = () => {
  if (!resetTimer){
    $('#resetStats').textContent = 'Click again to confirm';
    resetTimer = setTimeout(disarmReset, 4000);
    return;
  }
  disarmReset();
  state.stats = {}; state.history = []; save(); renderStats();
};

/* ---------- Drills ---------- */
const DRILLS = [
  ['Partner pass and set','Receiving','Beginner','2+','Partners stand 3 meters apart. One tosses, the other passes to a target, catches, and swaps. Focus on platform angle and moving to the ball.'],
  ['Serve and receive 6v6','Serving','Intermediate','12','One team serves, the other passes to a target at the net. Score a point for each pass that reaches the setter in the target zone.'],
  ['Target serving','Serving','Beginner','Any','Place cones or towels in zones 1, 5, and 6. Each player serves 10 balls and tracks how many hit a zone.'],
  ['Wall setting','Setting','Beginner','1','Set to a spot on the wall above head height. Do 20 clean contacts, then step back one stride and repeat.'],
  ['Hitting lines','Hitting','Intermediate','6+','Hitters line up at position 4. A coach or setter tosses, the hitter takes a full approach and swings to the open court.'],
  ['Block and cover','Blocking','Advanced','8','Middle and outside block a live hitter while back-row players cover tips and deflections. Rotate roles every 5 attacks.'],
  ['Pepper','Defense','Beginner','2-3','Pass, set, hit in a continuous rally with control. Keep the ball alive as long as you can.'],
  ['Queen of the court','Defense','Intermediate','9+','One side defends against a stream of attackers. Win a rally to stay on court, lose and rotate out.'],
  ['Transition footwork','Hitting','Advanced','6','From a block at the net, players backpedal off the net and take the approach on a free ball. Work on three-step and four-step timing.'],
  ['Serve receive triangle','Receiving','Intermediate','3','Three passers in a triangle receive serves from the opposite side. Call "mine" and communicate on every ball.'],
  ['Down Ball Hitting Drill','Hitting','Beginner','Any','Warm up your players’ hitting hands with this simple drill. Athletes position the ball in front of their hitting shoulder, then strike the ball against the floor using the entire area of their hitting hand.'],
  ['Toss Up Setting Drill','Setting','Beginner','Any','Train players on proper ball and body position while setting. Athletes place one foot slightly ahead of the other, then toss the ball above their heads and catch it with fingers spread.'],
  ['Fizzles Setting Drill','Setting','Beginner','Any','Help players get a feel for the ball in their hands with "fizzles." Players toss the ball above their heads, then set a low ball to themselves for three reps.'],
  ['Four Sets Drill','Setting','Beginner','Any','Work on low-to-high ball control with this basic setting drill. Players set a low ball to themselves for three reps, then finish with one high set.'],
  ['Low Catch Passing Drill','Receiving','Beginner','Any','Get players used to handling the ball in a low body position with this beginner passing drill. Athletes toss the ball high into the air, allow it to bounce once, then catch it just before it hits the floor a second time while in a low base.'],
  ['Volleyball Burpee Passing Drill','Receiving','Beginner','Any','A progression of the low catch passing drill that teaches players to move with the ball. After catching the ball in a low position, players tap it on the floor to the right, middle, and left of their bodies, then pop up to a standing position.'],
  ['Deliver and Pop Serve Drill','Serving','Beginner','Any','Get players comfortable with the overhand serve toss by teaching them to "deliver" the ball at the top of their reach, then drop the ball to the floor. Next, have them add a small toss at the delivery point, then contact the ball with a "pop" from their serving hand.'],
  ['10 to Kill Ball Control Drill','Ball Control','Intermediate','12','Practice ball control with this cooperative 6 vs. 6 drill that encourages both teams to work together. Once the ball has crossed the net 10 times, either side can attempt a kill to win a big point. The first team to score five big points wins!'],
  ['Popcorn Ball Control Drill','Ball Control','Beginner','Any','Get athletes comfortable with ball control using "long and strong" arms. Players bounce a volleyball from arm to arm using a single bounce, then progress to a double bounce.'],
  ['Big Kernel Little Kernel Ball Control Drill','Ball Control','Beginner','Any','In this variation on the popcorn drill, players practice control by bouncing a ball from arm to arm using a little bounce, big bounce pattern.'],
  ['Five-Second Rule Ball Control Drill','Ball Control','Intermediate','Any','Challenge your players with this variation on the popcorn drill that requires them to touch the floor on alternating high bounces.'],
  ['Muscle Memory Throws Drill','Hitting','Beginner','2','In this partner drill, players practice four muscle memory throws that help them develop proper hitting and serving technique.'],
  ['Serve Receive Wave Drill','Receiving','Intermediate','Any','Servers send balls across the net and opposing passers return the ball to a target player. After 10 good passes, servers and passers swap positions and the drill repeats for another 10 points.'],
  ['Flip Flop Passing Drill','Receiving','Beginner','3','Two players take turns tossing balls to a passer between them. After passing the ball to the first tosser, the passer rotates 180° to receive and return the ball to the second tosser.']
];
const SKILLS = ['Serving','Receiving','Setting','Hitting','Blocking','Defense','Ball Control'];
const DETAILS = {
  "Partner pass and set": "Partners start 3 meters apart. The tosser feeds an easy ball, the passer sends it to a target with a steady platform, then the partner sets it back. Swap roles every 10 reps. Coach the feet first: get behind the ball and stay low.",
  "Serve and receive 6v6": "Split into two teams of six. Servers rotate through the back row while the receiving team passes to the setter at the net. Play to a set number of good passes, such as 15. Coach target-zone awareness and clear communication on the seams.",
  "Target serving": "Place cones or towels in zones 1, 5, and 6 on the far side. Each player serves 10 balls and tracks how many land in a zone. Have players call their target before each serve and use the same routine every time.",
  "Wall setting": "Stand a stride from the wall and set to a spot above head height for 20 clean contacts. Step back one stride and repeat. Coach a stable base, hands shaped like a window above the forehead, and full leg and arm extension.",
  "Hitting lines": "Hitters line up at position 4 and take turns. A setter or coach tosses, and the hitter takes a full approach, jumps, and swings to the open court. Start with a three-step approach and watch the last two steps, the arm swing, and a balanced landing on two feet.",
  "Block and cover": "The middle and outside blockers face a live hitter while back-row players cover tips and deflections. Run 5 attacks per round, then rotate roles. Coach hands over the net, jumping after the hitter, and covering behind the block.",
  "Pepper": "Partners pass, set, and hit in a continuous controlled rally. The hit should be easy enough for the partner to dig. Count total contacts and try to beat the record. Coach quiet hands and keeping every ball playable.",
  "Queen of the court": "One side defends against a stream of attackers. Win a rally to stay on the court, lose and rotate out. Coach reading the hitter, staying low, and moving quickly into attack after a dig.",
  "Transition footwork": "Start at the net in a blocking posture. After the block, backpedal off the net, turn, and take the approach on a free ball from the setter. Coach opening up to the court on the way back and balanced timing into the three- or four-step approach.",
  "Serve receive triangle": "Three passers stand in a triangle across from a server. Passers call 'mine' on every serve and pass to a target. Coach seam communication, angled platforms, and a stable base before contact.",
  "Down Ball Hitting Drill": "Stand with the ball in front of your hitting shoulder, then strike it down to the floor with the whole palm of your hitting hand. Do 15 reps. Coach a high elbow, a quick wrist snap, and a full follow-through.",
  "Toss Up Setting Drill": "Take a stance with one foot slightly ahead of the other. Toss the ball above your forehead and catch it with your fingers spread in a window shape. Do 10 reps. Coach getting under the ball and bending the knees.",
  "Fizzles Setting Drill": "Toss the ball above your head, then set a low ball to yourself three times in a row. Coach soft hands, bent knees, and keeping the ball in the same spot above the forehead.",
  "Four Sets Drill": "Set a low ball to yourself three times, then finish with one high set. Repeat for 5 rounds. Coach even control on the low sets and extending the legs on the high one.",
  "Low Catch Passing Drill": "Toss the ball high, let it bounce once, then catch it just before the second bounce while in a low base with your arms out front. Coach staying low, quick feet, and watching the ball all the way into the hands.",
  "Volleyball Burpee Passing Drill": "After the low catch, tap the ball on the floor to your right, middle, and left, then pop up to a standing position. Move your feet to the ball each time. Coach moving with the ball and keeping a low base.",
  "Deliver and Pop Serve Drill": "First, hold the ball at the top of your reach and let it drop to the floor to practice the delivery. Next, add a small toss at that delivery point. Finally, contact the ball with a pop from your serving hand. Coach a consistent toss and contact out in front.",
  "10 to Kill Ball Control Drill": "Two teams of six keep the ball in play over the net with controlled contacts. After 10 crossings, either side may attack for a kill and a big point. First team to five big points wins. Coach controlled three-contact sequences and talking.",
  "Popcorn Ball Control Drill": "Bounce the ball from forearm to forearm with a single bounce, keeping your arms long and strong, then progress to a double bounce. Coach a flat platform and small, controlled bounces.",
  "Big Kernel Little Kernel Ball Control Drill": "Bounce the ball arm to arm with a little bounce, then a big bounce, and repeat the pattern. Coach arm angle and a steady platform for each size of bounce.",
  "Five-Second Rule Ball Control Drill": "Bounce the ball arm to arm and touch the floor on alternating high bounces. Coach getting back up quickly and regaining control of the ball.",
  "Muscle Memory Throws Drill": "Partners take turns with each of the four throws, copying the arm motion of a hit or serve. Switch after each throw. Coach elbow height and a full follow-through.",
  "Serve Receive Wave Drill": "Servers send balls across the net and the passers send each one to a target player. After 10 good passes, servers and passers swap and the drill starts again. Coach target accuracy and stable platforms.",
  "Flip Flop Passing Drill": "Two tossers stand opposite each other with a passer between them. The passer returns a pass to the first tosser, turns 180 degrees, then receives and returns a ball to the second tosser. Coach quick turns and resetting the platform."
};
let drillSkill = SKILLS[0], openDrill = null;
function ratingHTML(idx){
  if (!state.players.length) return '<p class="empty">Add players on the Roster tab to rate them.</p>';
  const r = state.ratings[DRILLS[idx][0]] || {};
  const sorted = [...state.players].sort((a,b) => (a.num??999)-(b.num??999));
  return sorted.map(p => `<div class="rate"><div class="rname">${esc(p.num != null ? '#'+p.num+' ' : '')}${esc(p.name)}</div><div class="scale" role="group" aria-label="Rating for ${esc(p.name)}">` +
    [1,2,3,4,5,6,7,8,9,10].map(n => `<button class="sc ${r[p.id]===n?'on':''}" data-rate="${idx}" data-p="${p.id}" data-n="${n}" aria-pressed="${r[p.id]===n}">${n}</button>`).join('') + '</div></div>').join('') +
    `<button class="btn alt" data-clearrate="${idx}">Clear ratings</button>`;
}
function renderDrills(){
  const q = $('#dSearch').value.toLowerCase();
  const list = DRILLS.filter(d => !q || (d[0]+d[4]).toLowerCase().includes(q));
  $('#drillPills').innerHTML = SKILLS.map(s => `<button class="pill" role="tab" data-s="${s}" aria-selected="${s===drillSkill}">${s}<small>${list.filter(d => d[1]===s).length}</small></button>`).join('');
  const g = list.filter(d => d[1] === drillSkill);
  $('#drillList').innerHTML = `<div class="group"><h2>${drillSkill}</h2>` + (g.length ? g.map(d => {
    const idx = DRILLS.indexOf(d), open = openDrill === idx;
    return `<div class="drill"><button class="dhead" data-open="${idx}" aria-expanded="${open}"><span class="dname">${esc(d[0])}</span><span class="tag">${esc(d[3])} players</span></button><p style="margin:8px 0 0">${esc(d[4])}</p>` +
      (open ? `<div class="dmore"><h4>How to run it</h4><p style="margin:0 0 14px">${esc(DETAILS[d[0]] || '')}</p><h4>Rate each player (1 to 10)</h4>${ratingHTML(idx)}</div>` : '') + '</div>';
  }).join('') : '<p class="empty">No drills in this skill match your search.</p>') + '</div>';
}
$('#drillList').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.open !== undefined){ openDrill = openDrill === +d.open ? null : +d.open; }
  else if (d.rate !== undefined){
    const name = DRILLS[+d.rate][0], r = (state.ratings[name] = state.ratings[name] || {});
    if (r[d.p] === +d.n) delete r[d.p]; else r[d.p] = +d.n;
    save();
  }
  else if (d.clearrate !== undefined){ delete state.ratings[DRILLS[+d.clearrate][0]]; save(); }
  else return;
  renderDrills();
});
$('#dSearch').addEventListener('input', renderDrills);
$('#drillPills').addEventListener('click', e => {
  const b = e.target.closest('.pill'); if (!b) return;
  drillSkill = b.dataset.s; renderDrills();
  $('#drillPills').querySelector('[aria-selected=true]').scrollIntoView({inline:'center', block:'nearest', behavior:'smooth'});
});

/* ---------- Whiteboard ---------- */
const POS_COLOR = {'Outside hitter':'#2563eb','Middle blocker':'#dc2626','Setter':'#facc15','Opposite':'#facc15','Libero':'#dc2626','Defensive specialist':'#0891b2'};
const dotHTML = p => `<span class="circ" style="background:${POS_COLOR[p.pos] || '#6b7280'};color:${POS_COLOR[p.pos] === '#facc15' ? '#111' : '#fff'}">${esc(p.num ?? p.name.slice(0,1))}</span><span class="lbl">${esc(p.name.split(' ')[0])}</span>`;
const cv = $('#cv'), ctx = cv.getContext('2d');
let penColor = '#111111', cur = null;
function drawCourt(){
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,720,440);
  ctx.fillStyle = '#f6f7f8'; ctx.fillRect(20,20,680,320);
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.strokeRect(20,20,680,320);
  ctx.beginPath(); ctx.moveTo(247,20); ctx.lineTo(247,340); ctx.moveTo(473,20); ctx.lineTo(473,340); ctx.stroke();
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(360,12); ctx.lineTo(360,348); ctx.stroke();
  ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(20,360); ctx.lineTo(700,360); ctx.stroke();
  ctx.fillStyle = '#9ca3af'; ctx.font = '14px system-ui, sans-serif'; ctx.fillText('Bench', 20, 380);
}
function redraw(){
  drawCourt(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 3;
  [...state.strokes, ...(cur ? [cur] : [])].forEach(st => {
    ctx.strokeStyle = st.c; ctx.beginPath();
    st.pts.forEach((q,i) => i ? ctx.lineTo(q[0],q[1]) : ctx.moveTo(q[0],q[1]));
    if (st.pts.length === 1) ctx.lineTo(st.pts[0][0]+.1, st.pts[0][1]);
    ctx.stroke();
  });
}
function renderBoard(){
  redraw();
  const n = state.players.length;
  const sorted = [...state.players].sort((a,b) => (a.num??999)-(b.num??999));
  const step = Math.min(0.08, 0.9 / Math.max(n,1));
  $('#boardHint').textContent = n ? 'Drag a dot to move a player. Draw lines with your mouse or finger.' : 'Add players on the Roster tab to see them here.';
  $('#legend').innerHTML = POSITIONS.map(o => `<span class="lg"><i style="background:${POS_COLOR[o]}"></i>${o}</span>`).join('');
  $('#dots').innerHTML = sorted.map((p,i) => {
    const q = state.board[p.id] || {x: 0.05 + i*step, y: 0.91};
    return `<div class="dot" data-id="${p.id}" style="left:${q.x*100}%;top:${q.y*100}%">${dotHTML(p)}</div>`;
  }).join('');
}
let drag = null;
$('#dots').addEventListener('pointerdown', e => {
  const d = e.target.closest('.dot'); if (!d) return;
  d.setPointerCapture(e.pointerId); drag = {el:d, id:d.dataset.id, pos:null}; d.classList.add('drag'); e.preventDefault();
});
$('#dots').addEventListener('pointermove', e => {
  if (!drag) return;
  const r = $('#boardWrap').getBoundingClientRect();
  const x = Math.min(.97, Math.max(.03, (e.clientX-r.left)/r.width));
  const y = Math.min(.94, Math.max(.05, (e.clientY-r.top)/r.height));
  drag.el.style.left = x*100 + '%'; drag.el.style.top = y*100 + '%'; drag.pos = {x,y};
});
['pointerup','pointercancel'].forEach(ev => $('#dots').addEventListener(ev, () => {
  if (!drag) return;
  drag.el.classList.remove('drag');
  if (drag.pos){ state.board[drag.id] = drag.pos; save(); }
  drag = null;
}));
const cpos = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX-r.left)*720/r.width*10)/10, Math.round((e.clientY-r.top)*440/r.height*10)/10]; };
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); cur = {c:penColor, pts:[cpos(e)]}; redraw(); });
cv.addEventListener('pointermove', e => { if (cur){ cur.pts.push(cpos(e)); redraw(); } });
['pointerup','pointercancel'].forEach(ev => cv.addEventListener(ev, () => { if (cur){ state.strokes.push(cur); cur = null; save(); redraw(); } }));
const PENS = [['#111111','Black'],['#dc2626','Red'],['#2563eb','Blue']];
$('#boardTools').innerHTML = PENS.map(([c,n]) => `<button class="swatch" style="background:${c}" data-c="${c}" aria-label="${n} pen" aria-pressed="${c===penColor}"></button>`).join('') +
  '<button class="btn alt" id="undoStroke">Undo line</button><button class="btn alt" id="clearLines">Clear lines</button><button class="btn alt" id="resetDots">Reset dots</button>';
$('#boardTools').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.c){ penColor = t.dataset.c; document.querySelectorAll('.swatch').forEach(b => b.setAttribute('aria-pressed', b === t)); }
  if (t.id === 'undoStroke'){ state.strokes.pop(); save(); redraw(); }
  if (t.id === 'clearLines'){ state.strokes = []; save(); redraw(); }
  if (t.id === 'resetDots'){ state.board = {}; save(); renderBoard(); }
});

/* ---------- Start ---------- */
renderRoster(); renderDrills(); showTab('roster');

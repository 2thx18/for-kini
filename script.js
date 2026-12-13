const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);

function shuffler(list) {
  let bag = [], last;
  return () => {
    if (!bag.length) bag = [...list].sort(() => Math.random() - 0.5);
    if (bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop());
    return (last = bag.pop());
  };
}

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

function burst(x, y, n = 14) {
  for (let i = 0; i < n; i++) {
    const h = document.createElement("span");
    h.className = "burst";
    h.textContent = Math.random() < 0.7 ? "♥" : "♡";
    h.style.cssText = `left:${x}px;top:${y}px;font-size:${rand(16, 34)}px;--dx:${rand(-140, 140)}px;--dy:${rand(-240, -40)}px;--r:${rand(-60, 60)}deg`;
    document.body.append(h);
    setTimeout(() => h.remove(), 1600);
  }
}
const burstFrom = (el, n) => {
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 2, n);
};

let flipping = false;
async function flip(toFront) {
  if (flipping) return;
  flipping = true;
  const page = document.querySelector("main");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches || !page.animate;

  const turn = async (from, to) => {
    if (calm) return;

    page.style.transformOrigin = `50% ${scrollY + innerHeight / 2 - page.offsetTop}px`;
    const anim = page.animate(
      [{ transform: `perspective(1200px) rotateY(${from}deg)` }, { transform: `perspective(1200px) rotateY(${to}deg)` }],
      { duration: 330, easing: "ease-in-out", fill: "forwards" });
    await anim.finished;
    return anim;
  };

  const out = await turn(0, 90);
  sendNoHome();
  document.body.classList.toggle("front", toFront);
  window.scrollTo({ top: 0, behavior: "instant" });
  if (out) out.cancel();
  const back = await turn(-90, 0);
  if (back) back.cancel();
  flipping = false;
}

$("openBtn").addEventListener("click", () => {
  burstFrom($("openBtn"), 18);
  flip(false);
});
$("backBtn").addEventListener("click", () => flip(true));

CONFIG.aboutYou.forEach(([front, back]) => {
  const b = document.createElement("button");
  b.className = "note";
  b.setAttribute("aria-expanded", "false");
  b.innerHTML = '<strong></strong><span class="peek">(tap)</span><span class="more" hidden></span>';
  b.querySelector("strong").textContent = front;
  b.querySelector(".more").textContent = back;
  b.addEventListener("click", () => {
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", open);
    b.querySelector(".more").hidden = !open;
  });
  $("notes").append(b);
});

const noBtn = $("noBtn"), yesBtn = $("yesBtn"), noSlot = $("noSlot");
const NEAR = 70;
const MARGIN = 14;
let dodges = 0, lastDodge = 0, pointer = { x: -999, y: -999 };

const probe = document.createElement("div");
probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
document.body.append(probe);

function safeArea() {
  const v = window.visualViewport;
  const s = getComputedStyle(probe);
  const left = v ? v.offsetLeft : 0, top = v ? v.offsetTop : 0;
  const width = v ? v.width : document.documentElement.clientWidth;
  const height = v ? v.height : window.innerHeight;
  return {
    left: left + MARGIN + parseFloat(s.paddingLeft),
    top: top + MARGIN + parseFloat(s.paddingTop),
    right: left + width - MARGIN - parseFloat(s.paddingRight),
    bottom: top + height - MARGIN - parseFloat(s.paddingBottom)
  };
}

const overlaps = (x, y, w, h, r, pad) =>
  x < r.right + pad && x + w > r.left - pad && y < r.bottom + pad && y + h > r.top - pad;

const distanceTo = (p, r) =>
  Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom));

function findSpot(w, h) {
  const a = safeArea(), yes = yesBtn.getBoundingClientRect();
  const maxX = Math.max(a.left, a.right - w), maxY = Math.max(a.top, a.bottom - h);
  const now = noBtn.getBoundingClientRect();
  let best = null, bestScore = -Infinity;
  const candidates = [[a.left, a.top], [maxX, a.top], [a.left, maxY], [maxX, maxY]];
  for (let i = 0; i < 80; i++) candidates.push([rand(a.left, maxX), rand(a.top, maxY)]);

  for (const [x, y] of candidates.sort(() => Math.random() - 0.5)) {
    if (overlaps(x, y, w, h, yes, 24)) continue;
    const away = distanceTo(pointer, { left: x, top: y, right: x + w, bottom: y + h });
    const jumped = Math.hypot(x - now.left, y - now.top);
    if (away > 110 && jumped > 80) return [x, y];
    if (away > bestScore) { bestScore = away; best = [x, y]; }
  }
  return best || [a.left, a.top];
}

function moveNo() {
  if (!noBtn.classList.contains("running")) {
    const r = noBtn.getBoundingClientRect();
    noSlot.style.width = r.width + "px";
    noSlot.style.height = r.height + "px";
    noBtn.style.left = r.left + "px";
    noBtn.style.top = r.top + "px";
    noBtn.classList.add("running");
    noBtn.offsetWidth;
  }
  const [x, y] = findSpot(noBtn.offsetWidth, noBtn.offsetHeight);
  noBtn.style.left = x + "px";
  noBtn.style.top = y + "px";
}

function dodge() {
  const now = performance.now();
  if (now - lastDodge < 120) return;
  lastDodge = now;
  noBtn.textContent = CONFIG.noTexts[dodges % CONFIG.noTexts.length];
  dodges++;
  yesBtn.style.scale = Math.min(1 + dodges * 0.025, 1.2);
  moveNo();
}

function sendNoHome() {
  noBtn.classList.remove("running");
  noBtn.style.left = noBtn.style.top = "";
  noSlot.style.width = noSlot.style.height = "";
}

noBtn.addEventListener("pointerdown", e => {
  e.preventDefault();
  pointer = { x: e.clientX, y: e.clientY };
  dodge();
});

noBtn.addEventListener("touchstart", e => e.preventDefault(), { passive: false });
noBtn.addEventListener("touchend", e => e.preventDefault(), { passive: false });

noBtn.addEventListener("click", e => {
  e.preventDefault();
  if (e.detail === 0) dodge();
});
noBtn.addEventListener("contextmenu", e => e.preventDefault());

document.addEventListener("pointermove", e => {
  if (e.pointerType === "touch" || noBtn.hidden || !noBtn.getClientRects().length) return;
  pointer = { x: e.clientX, y: e.clientY };
  if (distanceTo(pointer, noBtn.getBoundingClientRect()) < NEAR) dodge();
});

let queued = false;
function keepInBounds() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if (!noBtn.classList.contains("running")) return;
    const section = $("date").getBoundingClientRect();
    if (section.bottom < 80 || section.top > window.innerHeight - 80) return sendNoHome();
    const a = safeArea();
    const x = parseFloat(noBtn.style.left), y = parseFloat(noBtn.style.top);
    const w = noBtn.offsetWidth, h = noBtn.offsetHeight;
    if (x < a.left - 1 || y < a.top - 1 || x + w > a.right + 1 || y + h > a.bottom + 1 ||
        overlaps(x, y, w, h, yesBtn.getBoundingClientRect(), 8)) moveNo();
  });
}
window.addEventListener("scroll", keepInBounds, { passive: true });
window.addEventListener("resize", keepInBounds);
if (window.visualViewport) {
  visualViewport.addEventListener("resize", keepInBounds);
  visualViewport.addEventListener("scroll", keepInBounds);
}

yesBtn.addEventListener("click", () => {
  noBtn.hidden = true;
  noSlot.hidden = true;
  yesBtn.style.scale = 1;
  $("yesMsg").textContent = CONFIG.yesMessage;
  $("yesMsg").hidden = false;
  burstFrom(yesBtn, 36);
});

let hearts = 0;
$("heartBtn").addEventListener("click", () => {
  burstFrom($("heartBtn"), 16);
  hearts++;
  $("heartCount").textContent = hearts < 10
    ? `hearts sent: ${hearts * 16}`
    : `hearts sent: ${hearts * 16}. oki youre greedy`;
});

const nextLove = shuffler(CONFIG.loveAnswers.slice(1));
let asked = false;
$("loveBtn").addEventListener("click", () => {
  $("loveAnswer").textContent = asked ? nextLove() : CONFIG.loveAnswers[0];
  asked = true;
  burstFrom($("loveBtn"), 8);
});

const nextMiss = shuffler(CONFIG.missMessages);
$("missBtn").addEventListener("click", () => { $("missAnswer").textContent = nextMiss(); });

const [yy, mm, dd] = CONFIG.knownSince.split("-").map(Number);
const start = new Date(yy, mm - 1, dd);
function tick() {
  const s = Math.max(0, Math.floor((Date.now() - start) / 1000));
  $("days").textContent = Math.floor(s / 86400);
  $("clock").textContent = `and ${Math.floor(s / 3600) % 24} hours, ${Math.floor(s / 60) % 60} minutes, ${s % 60} seconds`;
}
tick();
setInterval(tick, 1000);

if (CONFIG.distanceKm) $("distanceText").textContent = `about ${CONFIG.distanceKm} km. rude. im still here though`;
else $("distance").hidden = true;

const nextReason = shuffler(CONFIG.reasons);
$("jarBtn").addEventListener("click", () => {
  const jar = $("jarBtn");
  jar.classList.remove("shake");
  jar.offsetWidth;
  jar.classList.add("shake");
  $("reason").textContent = nextReason();
  $("reason").hidden = false;
});

function fill(el, lines) {
  lines.forEach(line => {
    const p = document.createElement("p");
    p.textContent = line;
    el.append(p);
  });
}
fill($("envLetter"), CONFIG.envelopeLetter);
fill($("finalLetter"), CONFIG.finalLetter);

$("envBtn").addEventListener("click", () => {
  const open = $("envLetter").hidden;
  $("envLetter").hidden = !open;
  $("envBtn").setAttribute("aria-expanded", open);
  $("envBtn").setAttribute("aria-label", open ? "close the envelope" : "open the envelope");
});

const done = new Set(store.get("kini-plans") || []);
function showProgress() {
  const n = CONFIG.plans.filter(p => done.has(p)).length;
  $("progress").textContent =
    n === 0 ? "0 done. we have work to do" :
    n === CONFIG.plans.length ? "ALL of them?? oki we need a new list ♡" :
    `${n} of ${CONFIG.plans.length} done`;
}
CONFIG.plans.forEach(plan => {
  const li = document.createElement("li");
  li.innerHTML = '<label><input type="checkbox"><span class="box" aria-hidden="true"></span><span class="text"></span></label>';
  const input = li.querySelector("input");
  li.querySelector(".text").textContent = plan;
  input.checked = done.has(plan);
  input.addEventListener("change", () => {
    input.checked ? done.add(plan) : done.delete(plan);
    store.set("kini-plans", [...done]);
    showProgress();
    if (input.checked) burstFrom(li.querySelector(".box"), 7);
  });
  $("checklist").append(li);
});
showProgress();

let opener = null;
function popup(text) {
  opener = document.activeElement;
  $("popupText").textContent = text;
  $("popup").hidden = false;
  $("popupClose").focus({ preventScroll: true });
}
function closePopup() {
  $("popup").hidden = true;
  if (opener) opener.focus({ preventScroll: true });
}
$("popupClose").addEventListener("click", closePopup);
$("popup").addEventListener("click", e => { if (e.target === $("popup")) closePopup(); });

$("secretBtn").addEventListener("click", () => popup(CONFIG.secretMessage));

function tapEgg(el, times, message) {
  let n = 0;
  el.addEventListener("click", () => {
    burstFrom(el, 4);
    if (++n % times === 0) popup(message);
  });
}
tapEgg($("heroHeart"), 7, CONFIG.heartEggMessage);
tapEgg($("footHeart"), 5, CONFIG.footerEggMessage);

let typed = "";
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closePopup();
  if (e.key.length !== 1) return;
  typed = (typed + e.key.toLowerCase()).slice(-4);
  if (typed === "kini") for (let i = 1; i < 9; i++) burst(i * innerWidth / 9, innerHeight * rand(0.4, 0.9), 7);
});

const title = document.title;
document.addEventListener("visibilitychange", () => {
  document.title = document.hidden ? "come back :(" : title;
});


const cookieBtn = $("cookieBtn");
const nextFortune = shuffler(CONFIG.fortunes);
cookieBtn.addEventListener("click", () => {
  cookieBtn.classList.remove("wobble");
  cookieBtn.offsetWidth;
  cookieBtn.classList.add("wobble");
  setTimeout(() => cookieBtn.classList.add("opened"), 200);
  $("fortune").textContent = nextFortune();
  $("fortune").hidden = false;
});

function showForecast() {
  const list = $("fcList");
  list.textContent = "";
  [...CONFIG.forecast].sort(() => Math.random() - 0.5).slice(0, 3).forEach(([label, value]) => {
    const li = document.createElement("li");
    li.append(label);
    const b = document.createElement("b");
    b.textContent = value;
    li.append(b);
    if (/^\d+%$/.test(value)) {
      const bar = document.createElement("i");
      bar.style.setProperty("--p", value);
      li.append(bar);
    }
    list.append(li);
  });
}
$("fcBtn").addEventListener("click", showForecast);
showForecast();

const arena = $("arena"), gStart = $("gStart");
let gScore = 0, gOn = false, gClock = null, gSpawn = null;

function spawnHeart() {
  const h = document.createElement("span");
  const dur = rand(2, 3.2);
  h.className = "fall";
  h.textContent = Math.random() < 0.75 ? "♥" : "♡";
  h.style.cssText = `left:${rand(0, Math.max(0, arena.clientWidth - 56))}px;--h:${arena.clientHeight + 70}px;--d:${dur}s;font-size:${rand(30, 46)}px`;
  h.addEventListener("pointerdown", e => {
    e.preventDefault();
    if (!gOn || h.dataset.hit) return;
    h.dataset.hit = "1";
    gScore++;
    $("gScore").textContent = gScore;
    burst(e.clientX, e.clientY, 5);
    h.remove();
  });
  arena.append(h);
  setTimeout(() => h.remove(), dur * 1000 + 150);
}

function spawnLoop() {
  if (!gOn) return;
  spawnHeart();
  gSpawn = setTimeout(spawnLoop, rand(380, 620));
}

function endGame() {
  gOn = false;
  clearInterval(gClock);
  clearTimeout(gSpawn);
  arena.querySelectorAll(".fall").forEach(h => h.remove());
  const tier = CONFIG.gameEnds.filter(([min]) => gScore >= min).pop() || CONFIG.gameEnds[0];
  $("gEnd").textContent = `${gScore} hearts. ${tier[1]}`;
  $("gEnd").hidden = false;
  gStart.textContent = "again";
  gStart.hidden = false;
}

gStart.addEventListener("click", () => {
  gScore = 0;
  let left = 20;
  $("gScore").textContent = 0;
  $("gTime").textContent = left;
  $("gEnd").hidden = true;
  gStart.hidden = true;
  gOn = true;
  spawnLoop();
  gClock = setInterval(() => {
    $("gTime").textContent = --left;
    if (left <= 0) endGame();
  }, 1000);
});

const usedCoupons = new Set(store.get("kini-coupons") || []);
CONFIG.coupons.forEach(text => {
  const t = document.createElement("button");
  t.className = "ticket";
  t.textContent = text;
  t.classList.toggle("used", usedCoupons.has(text));
  t.addEventListener("click", () => {
    if (usedCoupons.has(text)) return;
    usedCoupons.add(text);
    store.set("kini-coupons", [...usedCoupons]);
    t.classList.add("used");
    burstFrom(t, 8);
  });
  $("tickets").append(t);
});

let qi = 0;
function showQuestion() {
  const box = $("quizBox");
  box.textContent = "";
  if (qi >= CONFIG.quiz.length) {
    const p = document.createElement("p");
    p.className = "reply";
    p.textContent = CONFIG.quizDone;
    const again = document.createElement("button");
    again.className = "btn pink";
    again.textContent = "play again";
    again.addEventListener("click", () => { qi = 0; showQuestion(); });
    box.append(p, again);
    return;
  }
  const item = CONFIG.quiz[qi];
  const q = document.createElement("p");
  q.className = "q";
  q.textContent = item.ask;
  box.append(q);
  const buttons = item.options.map(([text, reply]) => {
    const b = document.createElement("button");
    b.className = "btn plain";
    b.textContent = text;
    b.addEventListener("click", () => {
      buttons.forEach(x => x.disabled = true);
      const r = document.createElement("p");
      r.className = "reply";
      r.textContent = reply;
      const next = document.createElement("button");
      next.className = "btn red";
      next.textContent = qi === CONFIG.quiz.length - 1 ? "finish" : "next";
      next.addEventListener("click", () => { qi++; showQuestion(); });
      box.append(r, next);
    });
    box.append(b);
    return b;
  });
}
showQuestion();

function showPlaylist(key) {
  const list = CONFIG.playlists[key];
  $("tabMine").setAttribute("aria-pressed", key === "mine");
  $("tabHers").setAttribute("aria-pressed", key === "hers");
  $("plTitle").textContent = list.title;
  $("tracks").textContent = "";
  list.tracks.forEach(tr => {
    const li = document.createElement("li");
    li.innerHTML = '<span class="disc" aria-hidden="true"></span><div class="t-text"><b></b><span></span><em></em></div><a target="_blank" rel="noopener">play</a>';
    li.querySelector("b").textContent = tr.title;
    li.querySelector("span:not(.disc)").textContent = tr.artist;
    li.querySelector("em").textContent = tr.note;
    li.querySelector("a").href = tr.url || "https://www.youtube.com/results?search_query=" + encodeURIComponent(tr.title + " " + tr.artist);
    $("tracks").append(li);
  });
}
$("tabMine").addEventListener("click", () => showPlaylist("mine"));
$("tabHers").addEventListener("click", () => showPlaylist("hers"));
showPlaylist("mine");

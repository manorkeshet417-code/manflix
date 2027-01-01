(function () {
"use strict";
if (!window.supabase || !window.MANFLIX_CONFIG) {
  document.getElementById("loader").innerHTML =
    '<div style="text-align:center;padding:20px"><div class="logo">MANFLIX</div><p style="margin-top:16px;color:#ccc">' + (window.I18N ? I18N.t("We couldn't reach the server. Check your internet connection and refresh the page.") : "We couldn't reach the server. Check your internet connection and refresh the page.") + '</p></div>';
  return;
}
const { SUPABASE_URL, SUPABASE_KEY } = window.MANFLIX_CONFIG;
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = { user: null, profile: null, content: [], myList: new Set(), progress: new Map(), vps: [], vp: null, eps: [], likes: new Set(), stats: new Map(), season: {}, hero: null, guest: false, tab: "home", query: "", channel: null };
const KIND = { movie: "Movie", video: "Video", live: "Live stream", series: "Series", episode: "Episode" };
const t = (s, v) => (window.I18N ? window.I18N.t(s, v) : s);
const kindName = (k) => (k === "series" && window.I18N?.lang === "he" ? t("kind_series") : t(KIND[k] || k));
const catName = (c) => t((c || "General").trim());
const loc = () => (window.I18N ? window.I18N.locale() : "en-US");
const rtl = () => document.documentElement.dir === "rtl";

/* ---------------- helpers ---------------- */
function toast(msg, err = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast show" + (err ? " err" : "");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.className = "toast"), 3200);
}
function show(id) {
  ["landing", "who", "browse", "admin"].forEach((s) => $("#" + s).classList.toggle("hidden", s !== id));
  document.body.classList.toggle("browsing", id === "browse");
  window.scrollTo(0, 0);
}
function authView(which) {
  $("#landing-hero").classList.toggle("hidden", which !== "hero");
  $("#signup-form").classList.toggle("hidden", which !== "signup");
  $("#login-form").classList.toggle("hidden", which !== "login");
  $("#confirm-card").classList.toggle("hidden", which !== "confirm");
  $$(".form-error").forEach((e) => (e.textContent = ""));
}
// safe inside url('...'); addresses that are already encoded (%23) must not be encoded twice (%2523)
const cssUrl = (u) => encodeURI(u).replace(/%25(?=[0-9a-f]{2})/gi, "%").replace(/'/g, "%27");
function posterOf(c) {
  if (c.thumbnail_url) return c.thumbnail_url;
  const yt = c.video_url && ytInfo(c.video_url);
  return yt ? ytThumb(yt.id) : null;
}
function thumbHTML(c) {
  c = { ...c, thumbnail_url: posterOf(c) };
  return c.thumbnail_url
    ? `<img src="${esc(c.thumbnail_url)}" alt="${esc(c.title)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'ph',textContent:this.alt}))">`
    : `<div class="ph">${esc(c.title)}</div>`;
}
function liveNow(c) { return c.kind === "live" && c.is_live && !c.coming_soon; }
function fmtDate(d) { return d ? new Date(d + "T00:00:00").toLocaleDateString(loc(), { day: "numeric", month: "long", year: "numeric" }) : ""; }
// every title can have up to 2 trailers and 3 teasers: [{ kind, url } or { kind, path }]
const CLIP_MAX = { trailer: 2, teaser: 3 };
function clips(c) { return Array.isArray(c.trailers) ? c.trailers : []; }
function hasTrailer(c) { return clips(c).length > 0; }
const clipKind = (k) => (k === "teaser" ? t("Teaser") : t("Trailer"));
function trailerName(c) { return clipKind(clips(c)[0]?.kind); }
function clipName(c, i = 0) {
  const k = clips(c)[i], same = clips(c).filter((x) => x.kind === k?.kind);
  return clipKind(k?.kind) + (same.length > 1 ? ` ${same.indexOf(k) + 1}` : "");
}
function clipPoster(c, i) { const yt = clips(c)[i]?.url && ytInfo(clips(c)[i].url); return yt ? ytThumb(yt.id) : posterOf(c); }
function trailerBtn(c) { return hasTrailer(c) ? `<button class="btn btn-trailer" data-trailer="${c.id}">▶ ${trailerName(c)}</button>` : ""; }
function primaryBtn(c) {
  if (state.guest && isRecap(c) && !soon(c)) return `<button class="btn btn-white" data-recap>${t("▶ Play")}</button>`;
  if (state.guest && c.free && !soon(c)) return `<button class="btn btn-white" data-play="${c.id}">▶ ${liveNow(c) ? t("Watch Live") : t("Play")}</button>`;
  if (state.guest) return `<button class="btn btn-red" data-go="signup">${soon(c) ? t("Sign up free") : t("Sign up free to watch")}</button>`;
  if (soon(c)) {
    const inList = state.myList.has(c.id);
    return `<button class="btn btn-white" data-mylist="${c.id}" data-soon="1">${inList ? t("✓ Saved to My List") : t("🔔 Remind Me")}</button>`;
  }
  if (c.kind === "series") {
    const e = currentEp(c);
    return e ? `<button class="btn btn-white" data-play="${c.id}">▶ ${resumable(e) ? t("Resume") : t("Play")} ${esc(epCode(e))}</button>` : "";
  }
  if (resumable(c)) return `<button class="btn btn-white" data-play="${c.id}">▶ ${t("Resume")}</button>`;
  return `<button class="btn btn-white" data-play="${c.id}">▶ ${liveNow(c) ? t("Watch Live") : t("Play")}</button>`;
}

/* ---------------- spin-offs: titles that share a universe ---------------- */
function originOf(c) { return c.spinoff_of ? state.content.find((x) => x.id === c.spinoff_of) || null : null; }
function spinoffsOf(c) { return state.content.filter((x) => x.spinoff_of === c.id); }
function universeRoot(c) { const seen = new Set(); while (originOf(c) && !seen.has(c.id)) { seen.add(c.id); c = originOf(c); } return c; }
// the original first, then every spin-off (and spin-offs of spin-offs)
function universe(c) {
  const all = [universeRoot(c)];
  for (let i = 0; i < all.length; i++) spinoffsOf(all[i]).forEach((x) => { if (!all.includes(x)) all.push(x); });
  return all;
}

/* ---------------- match, new, top 10 ---------------- */
function isNew(c) { const d = Math.max(new Date(c.created_at || 0), c.release_at ? new Date(c.release_at) : 0); return !soon(c) && Date.now() - d < 14 * 864e5; }
function top10() { const l = state.content.filter((c) => !soon(c)).sort((a, b) => b.views - a.views).slice(0, 10); return l.length >= 3 ? l : []; }
// how well a title fits what this profile liked, saved and watched; null until there is something to go by
function matchPct(c) {
  if (!state.vp) return null;
  const cat = {}, kind = {}; let any = false;
  const add = (id, w) => {
    let x = byId(id); if (x && x.kind === "episode") x = seriesOf(x);
    if (!x) return;
    any = true; cat[x.category] = (cat[x.category] || 0) + w; kind[x.kind] = (kind[x.kind] || 0) + w;
  };
  state.likes.forEach((id) => add(id, 3)); state.myList.forEach((id) => add(id, 2)); state.progress.forEach((_, id) => add(id, 1));
  if (!any) return null;
  const share = (m, k) => (m[k] || 0) / Math.max(...Object.values(m));
  return Math.round(60 + 26 * share(cat, c.category) + 12 * share(kind, c.kind));
}
function matchHTML(c) {
  const p = matchPct(c);
  return (p ? `<span class="match">${t("{p}% Match", { p })}</span>` : "") + (isNew(c) ? `<span class="new-tag">${t("New")}</span>` : "");
}
function rankHTML(c) { const i = top10().findIndex((x) => x.id === c.id); return i < 0 ? "" : `<div class="rank"><i>TOP<b>10</b></i>${t("#{n} on MANFLIX", { n: i + 1 })}</div>`; }
function surprise() {
  const all = state.content.filter((c) => !soon(c) && c.kind !== "live" && (c.kind === "series" ? currentEp(c) : playable(c)) && c.id !== surprise.last);
  const fresh = all.filter((c) => !prog(c)), pool = fresh.length ? fresh : all;
  if (!pool.length) return toast(t("Nothing to pick from yet"));
  const c = pool[Math.floor(Math.random() * pool.length)];
  surprise.last = c.id;
  play(c.id); toast(t("🎲 We picked {title} for you", { title: c.title }));
}
function castOf(c) { return (c.cast_names || "").split(",").map((s) => s.trim()).filter(Boolean); }

/* ---------------- series & episodes ---------------- */
// state.content holds what the site lists; episodes live in state.eps and are reached through their series
function byId(id) { return state.content.find((x) => x.id === id) || state.eps.find((x) => x.id === id); }
// the 2026 recap opens at midnight on the viewer's own clock, like the countdown, and needs no account
const RECAP = new URL("films/2026-recap.mp4", location.href.split(/[?#]/)[0]).href;
const isRecap = (c) => /films\/2026-recap\.(mp4|jpg)/.test(`${c.video_url || ""} ${c.thumbnail_url || ""}`);
function setContent(rows) {
  rows.filter(isRecap).forEach((c) => { c.local = true; c.video_url = RECAP; c.release_at = new Date(2027, 0, 1).toISOString(); });
  state.eps = rows.filter((r) => r.kind === "episode").sort((a, b) => a.season - b.season || a.episode - b.episode);
  state.content = rows.filter((r) => r.kind !== "episode");
  state.content.forEach((c) => { if (c.kind === "series") c.views = (c.views || 0) + epsOf(c).reduce((n, e) => n + (e.views || 0), 0); });
}
function epsOf(c) { return state.eps.filter((e) => e.series_id === c.id); }
function seriesOf(e) { return state.content.find((x) => x.id === e.series_id); }
function epCode(e) { return t("S{s}:E{e}", { s: e.season, e: e.episode }); }
function playable(e) { return !soon(e) && !!(e.video_url || e.video_path); }
function nextAfter(e) {
  const list = state.eps.filter((x) => x.series_id === e.series_id), n = list[list.findIndex((x) => x.id === e.id) + 1];
  return n && playable(n) ? n : null;
}
function lastTouched(c) {
  const own = (e) => state.progress.get(e.id);
  return epsOf(c).filter(own).sort((a, b) => (own(b).updated_at || "").localeCompare(own(a).updated_at || ""))[0] || null;
}
// the episode a viewer should get when pressing Play on a series
function currentEp(c) {
  const eps = epsOf(c).filter(playable), last = lastTouched(c);
  if (!last || !playable(last)) return eps[0] || null;
  if (resumable(last)) return last;
  return state.progress.get(last.id).finished ? nextAfter(last) || eps[0] : last;
}
function lenText(c) {
  if (c.kind !== "series") return c.duration || "";
  const n = epsOf(c).length;
  return n === 1 ? t("1 episode") : t("{n} episodes", { n });
}
function leftLabel(c) { return (c.kind === "series" && currentEp(c) ? epCode(currentEp(c)) + " · " : "") + leftText(c); }
function episodesHTML(c) {
  const eps = epsOf(c), seasons = [...new Set(eps.map((e) => e.season))];
  if (!eps.length) return `<section class="tp-section" id="tp-eps"><h3>${t("Episodes")}</h3><p class="hint">${t("The first episodes are on their way.")}</p></section>`;
  const cur = currentEp(c);
  let sn = state.season[c.id];
  if (!seasons.includes(sn)) sn = cur ? cur.season : seasons[0];
  return `<section class="tp-section" id="tp-eps"><h3>${t("Episodes")}</h3>
    ${seasons.length > 1 ? `<div class="ep-seasons">${seasons.map((x) => `<button type="button" class="${x === sn ? "on" : ""}" data-season="${x}" data-series="${c.id}">${t("Season {n}", { n: x })}</button>`).join("")}</div>` : ""}
    <div class="ep-list">${eps.filter((e) => e.season === sn).map((e) => {
      const poster = posterOf(e) || posterOf(c), done = prog(e)?.finished && !resumable(e);
      const act = soon(e) ? "disabled" : state.guest ? 'data-go="signup"' : playable(e) ? `data-play="${e.id}"` : "disabled";
      return `<button type="button" class="ep ${cur && cur.id === e.id && !state.guest ? "current" : ""}" ${act}>
        <span class="ep-n">${e.episode}</span>
        <span class="ep-thumb" style="${poster ? `background-image:url('${cssUrl(poster)}')` : ""}"><i>${soon(e) ? "⏳" : state.guest ? "🔒" : "▶"}</i>${progressBar(e)}</span>
        <span class="ep-body"><b>${esc(e.title)}</b><small>${esc([soon(e) ? soonText(e) : resumable(e) ? leftText(e) : done ? t("✓ Watched") : "", e.duration && `\u2068${e.duration}\u2069`].filter(Boolean).join(" · "))}</small>
          <span class="ep-desc">${esc(e.description)}</span></span></button>`;
    }).join("")}</div></section>`;
}
// "next episode in 5…" card at the end of an episode
let nextTimer = null;
function cancelNext() { clearInterval(nextTimer); nextTimer = null; $("#next-ep").classList.add("hidden"); $("#next-ep").innerHTML = ""; }
function offerNext(e) {
  if (e.kind !== "episode" || nextTimer || $("#player").classList.contains("hidden")) return;
  const n = nextAfter(e);
  if (!n) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  let left = 5;
  const box = $("#next-ep"), poster = posterOf(n) || posterOf(seriesOf(n) || n);
  box.innerHTML = `<div class="ne-img" style="${poster ? `background-image:url('${cssUrl(poster)}')` : ""}"></div>
    <div class="ne-body"><small id="ne-count">${t("Next episode in {n}", { n: left })}</small><b>${esc(epCode(n))} · ${esc(n.title)}</b>
    <div class="ne-acts"><button type="button" class="btn btn-white btn-sm" data-next-play="${n.id}">▶ ${t("Play now")}</button><button type="button" class="btn btn-gray btn-sm" data-next-cancel>${t("Cancel")}</button></div></div>`;
  box.classList.remove("hidden");
  nextTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) return play(n.id);
    $("#ne-count").textContent = t("Next episode in {n}", { n: left });
  }, 1000);
}

/* ---------------- likes ---------------- */
function likeBtn(c) {
  if (soon(c) || !state.vp) return "";
  const on = state.likes.has(c.id);
  return `<button type="button" class="like-btn ${on ? "on" : ""}" data-like="${c.id}" aria-pressed="${on}" title="${on ? t("Remove like") : t("Like")}">👍 <span>${(c.likes || 0).toLocaleString(loc())}</span></button>`;
}
async function toggleLike(id) {
  const c = byId(id);
  if (!c || !state.vp || toggleLike.busy) return;
  toggleLike.busy = true;
  const has = state.likes.has(id);
  const paint = () => $$(`[data-like="${id}"]`).forEach((b) => (b.outerHTML = likeBtn(c)));
  const flip = (on, d) => { on ? state.likes.add(id) : state.likes.delete(id); c.likes = Math.max(0, (c.likes || 0) + d); paint(); };
  flip(!has, has ? -1 : 1);
  const { error } = has
    ? await sb.from("title_likes").delete().eq("content_id", id).eq("profile_id", state.vp.id)
    : await sb.from("title_likes").insert({ content_id: id, profile_id: state.vp.id });
  toggleLike.busy = false;
  if (error) { flip(has, has ? 1 : -1); toast(t("Couldn't save your like"), true); }
}

/* ---------------- guests: a shared title page without an account ---------------- */
function findRoute() {
  const rid = routeId();
  if (!rid) return null;
  const hits = [...state.content, ...state.eps].filter((x) => x.id.endsWith(rid));
  let hash = location.hash; try { hash = decodeURIComponent(hash); } catch {}
  const c = hits.find((x) => titleHash(x) === hash) || hits[0];
  return c && c.kind === "episode" ? seriesOf(c) : c || null;
}
async function enterGuest() {
  const { data, error } = await sb.rpc("public_titles");
  if (error || !data || state.user) { if (error) console.error(error); return false; }
  setContent(data);
  const c = findRoute();
  if (!c) { setContent([]); return false; }
  state.guest = true;
  document.body.classList.add("guest");
  show("browse"); renderTitlePage(c, true);
  return true;
}
function exitGuest() {
  if (!state.guest) return;
  if (titleOpen()) closeTitlePage();
  state.guest = false; setContent([]);
  document.body.classList.remove("guest");
}

// titles marked free in the database play without an account; the landing page links straight to them
async function renderFree() {
  const box = $("#free-titles");
  if (!renderFree.rows) {
    const { data, error } = await sb.rpc("public_titles");
    if (error || !data) return;
    renderFree.rows = data.filter((c) => c.free);
  }
  const list = [...renderFree.rows].sort((a, b) => soon(a) - soon(b));
  box.classList.toggle("hidden", !list.length);
  box.innerHTML = `<h3>${t("🔓 Watch without an account")}</h3><div class="free-cards">${list.map((c) => `<a class="card" href="${esc(titleHash(c))}">${cardInner(c)}</a>`).join("")}</div>`;
}

/* ---------------- banner video ---------------- */
function ytPreviewSrc(id, start) {
  const q = new URLSearchParams({ autoplay: "1", mute: "1", controls: "0", modestbranding: "1", rel: "0", playsinline: "1", loop: "1", playlist: id, disablekb: "1", iv_load_policy: "3", enablejsapi: "1" });
  if (start) q.set("start", start);
  if (location.protocol.startsWith("http")) q.set("origin", location.origin);
  return `https://www.youtube.com/embed/${id}?${q}`;
}
function ytCmd(frame, func, args = []) { try { frame.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), "*"); } catch {} }
let heroTimer = null;
function stopHero() {
  clearTimeout(heroTimer);
  $$("#hero .hero-media, #hero .hero-sound").forEach((el) => el.remove());
  $("#hero").classList.remove("playing");
}
function startHero(c) {
  clearTimeout(heroTimer);
  const h = $("#hero"), ps = c && previewSource(c);
  if (!ps || $(".hero-media", h)) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData) return;
  heroTimer = setTimeout(async () => {
    const ok = () => h.dataset.id === c.id && h.offsetParent && !$(".hero-media", h) && $("#player").classList.contains("hidden");
    if (!ok()) return;
    let src = null;
    try { src = await sourceOf(c, ps.trailer); } catch {}
    if (!src || !ok() || (!src.yt && src.type !== "video")) return;
    const box = document.createElement("div");
    box.className = "hero-media";
    box.innerHTML = src.yt
      ? `<iframe class="hero-vid auto-vid" src="${ytPreviewSrc(src.yt)}" title="" tabindex="-1" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe>`
      : `<video class="hero-vid" muted autoplay loop playsinline src="${esc(src.src)}"></video>`;
    h.prepend(box);
    const v = $(".hero-vid", box), snd = document.createElement("button");
    snd.type = "button"; snd.className = "hero-sound"; snd.textContent = "🔇";
    snd.title = snd.ariaLabel = t("Sound on");
    snd.onclick = () => {
      const on = snd.textContent === "🔇";
      if (src.yt) { ytCmd(v, on ? "unMute" : "mute"); if (on) ytCmd(v, "setVolume", [70]); } else v.muted = !on;
      v.dataset.sound = on ? "1" : "";
      snd.textContent = on ? "🔊" : "🔇";
      snd.title = snd.ariaLabel = on ? t("Sound off") : t("Sound on");
    };
    h.append(snd);
    if (src.yt) v.addEventListener("load", () => { try { v.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1 }), "*"); } catch {} });
    else { v.muted = true; v.addEventListener("playing", () => { v.classList.add("on"); h.classList.add("playing"); }, { once: true }); }
  }, 1200);
}
// pause the banner while it is off screen (scrolled away, or another page is open)
if ("IntersectionObserver" in window) new IntersectionObserver(([en]) => {
  const v = $("#hero .hero-vid");
  if (!v) return;
  if (v.tagName === "VIDEO") en.isIntersecting ? v.play().catch(() => {}) : v.pause();
  else ytCmd(v, en.isIntersecting ? "playVideo" : "pauseVideo");
}, { threshold: 0.15 }).observe($("#hero"));

/* ---------------- release moments (Israel time) ---------------- */
const IL = "Asia/Jerusalem";
function israelTime(dateStr, timeStr = "00:00") {
  const guess = new Date(`${dateStr}T${timeStr}:00Z`);
  const g = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: IL, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess).map((p) => [p.type, p.value]));
  const asIL = Date.UTC(+g.year, +g.month - 1, +g.day, +g.hour % 24, +g.minute);
  return new Date(guess.getTime() - (asIL - guess.getTime()));
}
function releaseAt(c) { return c.release_at ? new Date(c.release_at) : c.release_date ? israelTime(c.release_date) : null; }
const tzOf = (c) => (c.local ? undefined : IL); // undefined = the viewer's own time zone
function timeIL(d, timeZone = IL) { return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone }); }
function soon(c) { if (!c.coming_soon) return false; const r = releaseAt(c); return !(r && r.getTime() <= Date.now()); }
function soonText(c) {
  const r = releaseAt(c);
  if (!r) return t("Coming soon to MANFLIX");
  const date = r.toLocaleDateString(loc(), { day: "numeric", month: "long", year: "numeric", timeZone: tzOf(c) });
  const tm = c.local ? "00:00" : timeIL(r);
  return tm === "00:00" ? t("Coming {date}", { date }) : t("Coming {date} at {time}", { date, time: tm });
}
function relText(c) {
  const r = releaseAt(c), date = r.toLocaleDateString(loc(), { day: "numeric", month: "long", year: "numeric", timeZone: tzOf(c) }), tm = c.local ? "00:00" : timeIL(r);
  return tm === "00:00" ? date : `${date} · ${tm}`;
}
function cdParts(c) {
  const r = releaseAt(c);
  const s = r ? Math.max(0, Math.floor((r.getTime() - Date.now()) / 1000)) : 0;
  return [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
}
function countdownHTML(c) {
  if (!soon(c) || !releaseAt(c)) return "";
  const v = cdParts(c), u = [t("Days"), t("Hours"), t("Minutes"), t("Seconds")];
  return `<div class="countdown" data-cd="${c.id}"><span class="cd-label">${t("Premieres in")}</span><div class="cd-boxes">${v.map((n, i) => `<div><b>${String(n).padStart(2, "0")}</b><span>${u[i]}</span></div>`).join("")}</div></div>`;
}
function tick() {
  $$("[data-cd]").forEach((el) => {
    const c = byId(el.dataset.cd);
    if (!c) return;
    const v = cdParts(c);
    $$("b", el).forEach((b, i) => { const s = String(v[i]).padStart(2, "0"); if (b.textContent !== s) b.textContent = s; });
  });
  const ids = [...state.content, ...state.eps].filter(soon).map((c) => c.id).join();
  if (tick.last !== undefined && ids !== tick.last && (state.vp || state.guest)) {
    // announce only titles that really opened, not ones that were deleted
    if (tick.last.split(",").some((id) => id && byId(id) && !soon(byId(id)))) toast(t("🎉 Out now on MANFLIX!"));
    refreshViews();
  }
  tick.last = ids;
}
setInterval(tick, 1000);

/* ---------------- new year 2027; disappears by itself after January 2 ---------------- */
// midnight on the viewer's own clock: the device's time zone tells the country's time, so no location is asked for or sent
const NY = { at: new Date(2027, 0, 1).getTime(), end: new Date(2027, 0, 3).getTime(), final: null };
NY.before = Date.now() < NY.at;
// the recap: a signed-in viewer gets the real title (it remembers where they stopped), everyone else just the film
function recapBar() {
  return Date.now() >= NY.at ? `<button type="button" class="btn btn-white ny-film" data-recap>${t("▶ Watch our 2026 film")}</button>`
    : `<small class="ny-soon">${t("🎬 At midnight, our 2026 film opens right here")}</small>`;
}
async function playRecap() {
  if (Date.now() < NY.at) return;
  $$(".ny-party").forEach((el) => el.remove());
  const c = state.vp && state.content.find(isRecap);
  if (c) return play(c.id);
  play.n = (play.n || 0) + 1; tracker.stop(); stopHero();
  $("#player-ext").classList.add("hidden"); $("#player-next").classList.add("hidden");
  $("#player-title").textContent = "2026: THE SHORT VERSION";
  $("#player").classList.remove("hidden"); document.body.style.overflow = "hidden";
  await mountSource($("#player-stage"), { type: "video", src: RECAP }, "2026");
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-recap]")) { e.stopPropagation(); e.preventDefault(); playRecap(); } }, true);
// greetings that fly over everyone's screen. Only a greeting number and a country code travel, never text,
// and both must be on these lists, so nobody can make other people see words of their own.
const WISHES = ["🎆 Happy New Year", "🎉 Hello 2027", "✨ Good luck in 2027", "🥳 Let's celebrate", "❤️ Love to everyone", "👋 Goodbye 2026"];
const LANDS = "AR AU AT BE BR BG CA CL CN CO HR CY CZ DK EG EE FI FR GE DE GR HU IS IN ID IE IL IT JP JO KE LV LT LU MY MT MX MA NL NZ NG NO PE PH PL PT RO SA RS SG SK SI ZA KR ES SE CH TH TR UA AE GB US VN".split(" ");
const ZONES = { "Asia/Jerusalem": "IL", "Asia/Tel_Aviv": "IL", "Europe/London": "GB", "Europe/Paris": "FR", "Europe/Berlin": "DE", "Europe/Madrid": "ES", "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE", "Europe/Vienna": "AT", "Europe/Zurich": "CH", "Europe/Stockholm": "SE", "Europe/Oslo": "NO", "Europe/Copenhagen": "DK", "Europe/Helsinki": "FI", "Europe/Warsaw": "PL", "Europe/Prague": "CZ", "Europe/Budapest": "HU", "Europe/Bucharest": "RO", "Europe/Athens": "GR", "Europe/Lisbon": "PT", "Europe/Dublin": "IE", "Europe/Kyiv": "UA", "Europe/Kiev": "UA", "Europe/Istanbul": "TR", "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Phoenix": "US", "America/Los_Angeles": "US", "America/Toronto": "CA", "America/Vancouver": "CA", "America/Mexico_City": "MX", "America/Sao_Paulo": "BR", "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Bangkok": "TH", "Asia/Singapore": "SG", "Asia/Dubai": "AE", "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Pacific/Auckland": "NZ", "Africa/Johannesburg": "ZA" };
const wish = { g: 0, c: ZONES[Intl.DateTimeFormat().resolvedOptions().timeZone] || "", ch: null, ok: false, last: 0 };
const landName = (c) => { try { return new Intl.DisplayNames([loc()], { type: "region" }).of(c); } catch { return c; } };
const wishText = (g, c) => (c ? t("{wish} from {country}!", { wish: t(WISHES[g]), country: landName(c) }) : t(WISHES[g]) + "!");
function wishBar() {
  const lands = LANDS.map((c) => [c, landName(c)]).sort((a, b) => a[1].localeCompare(b[1], loc()));
  return `<div class="ny-wish"><b>${t("💌 Send a greeting to everyone who is here now")}</b><div>
    <select data-wish="g" aria-label="${esc(t("Greeting"))}">${WISHES.map((w, i) => `<option value="${i}" ${i === wish.g ? "selected" : ""}>${esc(t(w))}</option>`).join("")}</select>
    <select data-wish="c" aria-label="${esc(t("Country"))}"><option value="">${t("Without a country")}</option>${lands.map(([c, n]) => `<option value="${c}" ${c === wish.c ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
    <button type="button" class="btn btn-red" data-wish-send>${t("Send 🚀")}</button></div></div>`;
}
function flyWish(g, c, mine = false) {
  if (!Number.isInteger(g) || !WISHES[g] || (c !== "" && !LANDS.includes(c))) return;
  const here = $(".ny-party") || $$(".ny").some((el) => { const r = el.getBoundingClientRect(); return r.height && r.bottom > 0 && r.top < innerHeight; });
  if (!here || document.hidden || !$("#player").classList.contains("hidden")) return;
  let sky = $("#ny-sky");
  if (!sky) { sky = document.createElement("div"); sky.id = "ny-sky"; sky.dataset.noi18n = ""; sky.setAttribute("aria-hidden", "true"); document.body.append(sky); }
  if (!mine && sky.children.length >= 12) return;
  const el = document.createElement("span");
  el.textContent = wishText(g, c); el.className = mine ? "mine" : ""; el.dir = "auto";
  sky.append(el);
  el.style.left = 8 + Math.random() * Math.max(0, innerWidth - el.offsetWidth - 16) + "px";
  setTimeout(() => el.remove(), 7000);
}
function joinWishes() {
  if (wish.ch || Date.now() >= NY.end) return;
  wish.ch = sb.channel("ny-2027-greetings", { config: { broadcast: { self: false, ack: true } } })
    .on("broadcast", { event: "wish" }, ({ payload }) => flyWish(payload?.g, payload?.c))
    .subscribe((s) => { wish.ok = s === "SUBSCRIBED"; });
}
async function sendWish() {
  if (Date.now() - wish.last < 4000) return toast(t("One moment, your last greeting is still flying"));
  if (!wish.ok) return toast(t("Couldn't send the greeting. Try again in a moment."), true);
  wish.last = Date.now();
  const r = await wish.ch.send({ type: "broadcast", event: "wish", payload: { g: wish.g, c: wish.c } }).catch(() => "error");
  if (r !== "ok") { wish.last = 0; return toast(t("Couldn't send the greeting. Try again in a moment."), true); }
  flyWish(wish.g, wish.c, true);
}
document.addEventListener("change", (e) => { const k = e.target.dataset?.wish; if (k) { wish[k] = k === "g" ? +e.target.value : e.target.value; $$(`[data-wish="${k}"]`).forEach((s) => (s.value = e.target.value)); e.target.blur(); } });
document.addEventListener("click", (e) => { if (e.target.closest("[data-wish-send]")) sendWish(); });
const NY_CITIES = [["Auckland", 13], ["Tokyo", 9], ["New Delhi", 5.5], ["Jerusalem", 2], ["London", 0], ["New York", -5], ["Los Angeles", -8]]; // hours from UTC on January 1
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function nyZone() { // "Israel Time", "Eastern Time", "שעון ישראל"...
  try { return new Intl.DateTimeFormat(loc(), { timeZoneName: "longGeneric" }).formatToParts(new Date(NY.at)).find((p) => p.type === "timeZoneName").value; } catch { return ""; }
}
function nyCities() {
  const mine = -new Date(NY.at).getTimezoneOffset() / 60;
  return NY_CITIES.map(([name, h]) => {
    const m = Math.ceil((Date.UTC(2027, 0, 1) - h * 36e5 - Date.now()) / 6e4);
    return `<span class="ny-city ${m <= 0 ? "in" : ""} ${h === mine ? "mine" : ""}"><small>${esc(t(name))}</small><b>${m <= 0 ? "🎉 2027" : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`}</b></span>`;
  }).join("");
}
function nyInner() {
  const year = '<div class="ny-year" aria-label="2027"><span>2</span><span>0</span><span>2</span><span>7</span></div>';
  const world = `<div class="ny-world"><h4>${t("🌍 Midnight around the world")}</h4><div class="ny-cities">${nyCities()}</div></div>`;
  const tap = calm.matches ? "" : `<small class="ny-tap">${t("✨ Tap the sky to launch fireworks")}</small>`;
  if (Date.now() >= NY.at) return `<div class="ny-label">${t("Happy New Year from Man Studio!")}</div>${year}${recapBar()}${wishBar()}${world}${tap}`;
  const u = [t("Days"), t("Hours"), t("Minutes"), t("Seconds")];
  return `<div class="ny-label">${t("The countdown to")}</div>${year}
    <div class="ny-clock">${u.map((x) => `<div><b>00</b><span>${x}</span></div>`).join("<i>:</i>")}</div>
    ${nyZone() ? `<small class="ny-zone">${esc(t("Until midnight, {zone}", { zone: nyZone() }))}</small>` : ""}${recapBar()}${wishBar()}${world}${tap}`;
}
function nyTick() {
  const now = Date.now(), s = Math.max(0, Math.ceil((NY.at - now) / 1000));
  const v = [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
  $$(".ny").forEach((el) => {
    if (now >= NY.end) { el.classList.add("hidden"); return; }
    if (!el.firstChild) {
      el.innerHTML = '<canvas></canvas><div class="ny-in"></div>';
      joinWishes();
      if (!calm.matches) { const show = fireworks($("canvas", el), { every: 2600, small: true }); el.addEventListener("click", (e) => { if (e.target.closest(".ny-wish")) return; const r = el.getBoundingClientRect(); show.burst(e.clientX - r.left, e.clientY - r.top); }); }
    }
    const key = (now >= NY.at) + (window.I18N?.lang || "");
    if (el.dataset.key !== key) { el.dataset.key = key; $(".ny-in", el).innerHTML = nyInner(); }
    $$(".ny-clock b", el).forEach((b, i) => {
      const x = String(v[i]).padStart(2, "0");
      if (b.textContent === x) return;
      b.textContent = x; b.classList.remove("drop"); void b.offsetWidth; b.classList.add("drop");
    });
    const min = String(Math.floor(now / 6e4));
    if (el.dataset.min !== min) { el.dataset.min = min; $(".ny-cities", el).innerHTML = nyCities(); }
  });
  if (!NY.before) return;
  // the last ten seconds fill the screen, unless someone is watching a video or typing
  const busy = !$("#player").classList.contains("hidden") || (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") && !document.activeElement.closest(".ny-wish"));
  if (now < NY.at && s <= 10 && !busy && NY.final === null) {
    NY.final = document.createElement("div");
    NY.final.className = "ny-party ny-final";
    NY.final.onclick = () => NY.final.remove();
    document.body.append(NY.final);
  }
  if (NY.final?.isConnected && now < NY.at) {
    if (busy) NY.final.remove();
    else if (NY.final.dataset.n !== String(s)) { NY.final.dataset.n = s; NY.final.innerHTML = `<div><b class="ny-num">${s}</b></div>`; }
  }
  if (now >= NY.at) { // only for someone who was here before midnight
    NY.before = false;
    NY.final?.remove();
    if (now - NY.at < 60000) busy ? toast(t("🎆 Happy New Year from Man Studio!")) : nyParty();
  }
}
function nyParty() {
  const box = document.createElement("div");
  box.className = "ny-party";
  box.innerHTML = `<canvas></canvas><div><div class="ny-year big"><span>2</span><span>0</span><span>2</span><span class="swap"><em>6</em><em>7</em></span></div><p>${t("🎆 Happy New Year from Man Studio!")}</p><button type="button" class="btn btn-white btn-xl ny-film" data-recap>${t("▶ Watch our 2026 film")}</button></div>`;
  box.onclick = () => box.remove();
  document.body.append(box);
  setTimeout(() => box.remove(), 24000);
  if (!calm.matches) fireworks($("canvas", box), { every: 420, confetti: true, sound: introSound() && !!navigator.userActivation?.hasBeenActive });
}
// rockets, bursts, twinkling stars; stops by itself when the canvas leaves the page and rests while it is off screen
function fireworks(cv, { every, small = false, confetti = false, sound = false }) {
  const g = cv.getContext("2d"), max = small ? 420 : 1100, colors = [45, 0, 200, 285, 330, 130];
  let W = 0, H = 0, sparks = [], rockets = [], stars = [], paper = [], next = 0, seen = true, last = 0, ac = null;
  if (sound) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  const rnd = (a, b) => a + Math.random() * (b - a);
  function size() {
    W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight;
    stars = Array.from({ length: Math.round(W * H / 5200) }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.4, 1.5), p: rnd(0, 6.28) }));
  }
  function boom() {
    if (!ac) return;
    const n = ac.sampleRate * 0.6, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const src = ac.createBufferSource(), lp = ac.createBiquadFilter(), v = ac.createGain();
    src.buffer = buf; lp.type = "lowpass"; lp.frequency.value = rnd(280, 700); v.gain.value = 0.22;
    src.connect(lp).connect(v).connect(ac.destination); src.start();
  }
  function burst(x, y) {
    if (sparks.length > max) return;
    const hue = colors[Math.floor(Math.random() * colors.length)], second = Math.random() < 0.4 ? hue + 60 : hue, ring = Math.random() < 0.3, n = small ? 46 : 95, power = small ? 2.6 : 5.2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rnd(-0.06, 0.06), sp = ring ? power * 0.85 : power * Math.sqrt(Math.random());
      sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, fade: rnd(0.009, 0.018), hue: i % 2 ? hue : second });
    }
    boom();
  }
  function frame(now) {
    if (!cv.isConnected) { ac?.close(); return; }
    requestAnimationFrame(frame);
    if (!seen || document.hidden || !cv.clientWidth) { last = 0; return; }
    if (cv.width !== cv.clientWidth || cv.height !== cv.clientHeight) size();
    const k = last ? Math.min(3, (now - last) / 16.7) : 1; last = now; // same speed on every screen
    if (now > next && sparks.length < max) { next = now + every * rnd(0.6, 1.4); rockets.push({ x: rnd(W * 0.08, W * 0.92), y: H, vy: -rnd(0.013, 0.018) * H, top: rnd(H * 0.1, H * (small ? 0.4 : 0.5)) }); }
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    stars.forEach((s) => { g.fillStyle = `rgba(255,240,205,${0.25 + 0.4 * Math.abs(Math.sin(now / 1100 + s.p))})`; g.fillRect(s.x, s.y, s.r, s.r); });
    rockets = rockets.filter((r) => {
      r.y += r.vy * k;
      const tail = g.createLinearGradient(0, r.y, 0, r.y + 34); tail.addColorStop(0, "rgba(255,225,150,.95)"); tail.addColorStop(1, "rgba(255,150,40,0)");
      g.fillStyle = tail; g.fillRect(r.x - 1, r.y, 2, 34);
      if (r.y > r.top) return true;
      burst(r.x, r.y); return false;
    });
    g.lineCap = "round"; g.lineWidth = small ? 1.6 : 2.4;
    sparks = sparks.filter((p) => p.life > 0);
    sparks.forEach((p) => {
      p.px += (p.x - p.px) * 0.28 * k; p.py += (p.y - p.py) * 0.28 * k;
      p.x += p.vx * k; p.y += p.vy * k; p.vy += 0.035 * k; p.vx *= 0.985; p.vy *= 0.985; p.life -= p.fade * k;
      const a = Math.max(0, p.life) * (p.life < 0.35 ? rnd(0.3, 1) : 1);
      g.strokeStyle = `hsla(${p.hue},100%,${58 + 25 * Math.max(0, p.life)}%,${a})`;
      g.beginPath(); g.moveTo(p.px, p.py); g.lineTo(p.x, p.y); g.stroke();
    });
    g.globalCompositeOperation = "source-over";
    paper.forEach((c) => {
      c.y += c.v * k; c.a += c.s * k; if (c.y > H + 12) { c.y = -12; c.x = rnd(0, W); }
      g.save(); g.translate(c.x + Math.sin(c.a) * 14, c.y); g.rotate(c.a); g.scale(1, Math.cos(c.a * 1.7)); g.fillStyle = c.c; g.fillRect(-4, -6, 8, 12); g.restore();
    });
  }
  size();
  if (confetti) paper = Array.from({ length: Math.min(130, W / 6) }, () => ({ x: rnd(0, W), y: rnd(-H, 0), v: rnd(1.4, 3.4), a: rnd(0, 6), s: rnd(-0.07, 0.07), c: `hsl(${colors[Math.floor(Math.random() * colors.length)]},95%,60%)` }));
  if ("IntersectionObserver" in window) new IntersectionObserver(([en]) => { seen = en.isIntersecting; }).observe(cv);
  requestAnimationFrame(frame);
  return { burst };
}
setInterval(nyTick, 200);
nyTick();
function refreshViews() {
  if ($("#browse").classList.contains("hidden")) return;
  if (titleOpen()) { if (!$("#tp-trailer iframe, #tp-trailer video")) route(); }
  else renderBrowse();
}

/* ---------------- watch progress ---------------- */
function prog(c) { if (c.kind === "series") { const e = currentEp(c); return e ? state.progress.get(e.id) : undefined; } return state.progress.get(c.id); }
function resumable(c) { const p = prog(c); return !!(p && p.duration > 0 && p.position > 5 && p.position < p.duration - 20); }
function pct(c) { const p = prog(c); return p && p.duration ? Math.min(100, Math.max(2, (p.position / p.duration) * 100)) : 0; }
function fmtClock(sec) { sec = Math.floor(sec); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); }
function leftText(c) { const p = prog(c); const m = Math.max(1, Math.round((p.duration - p.position) / 60)); return t("{m} min left", { m }); }
function progressBar(c) { return resumable(c) ? `<div class="card-progress"><i style="width:${pct(c)}%"></i></div>` : ""; }
async function saveProgress(c, position, duration) {
  if (!state.vp || !c || !duration || !isFinite(duration)) return;
  const done = position / duration > 0.95, old = state.progress.get(c.id);
  if (!done && (duration < 30 || position < 5)) return;
  const row = {
    profile_id: state.vp.id, content_id: c.id, position: done ? 0 : position, duration,
    finished: done || !!old?.finished, max_pct: done ? 100 : Math.min(100, Math.max(old?.max_pct || 0, (position / duration) * 100)),
    updated_at: new Date().toISOString(),
  };
  state.progress.set(c.id, row);
  const { error } = await sb.from("watch_progress").upsert(row, { onConflict: "profile_id,content_id" });
  if (error) console.warn("progress", error);
}
function continueList(list) {
  const last = (c) => { const x = c.kind === "series" ? lastTouched(c) : c; return x ? state.progress.get(x.id) : null; };
  const keep = (c) => {
    if (soon(c)) return false;
    if (c.kind !== "series") return resumable(c);
    const e = lastTouched(c);
    return !!e && (resumable(e) || !!(state.progress.get(e.id).finished && nextAfter(e)));
  };
  return list.filter(keep).sort((a, b) => (last(b).updated_at || "").localeCompare(last(a).updated_at || ""));
}
// Tracks the main player: <video> directly, YouTube through the IFrame API
const tracker = {
  c: null, timer: null, yt: null, video: null, last: [0, 0],
  stop() {
    if (this.c) this.flush();
    clearInterval(this.timer); this.timer = null;
    clearInterval(this.skip); this.skip = null; $("#player-skip").classList.add("hidden");
    try { this.yt && this.yt.destroy && this.yt.destroy(); } catch {}
    this.yt = this.video = this.c = null;
  },
  read() {
    try {
      if (this.video) return [this.video.currentTime, this.video.duration];
      if (this.yt && this.yt.getCurrentTime) return [this.yt.getCurrentTime(), this.yt.getDuration()];
    } catch {}
    return null;
  },
  flush() { const r = this.read(); if (r && r[0] && Math.abs(r[0] - this.last[0]) > 1) { this.last = r; saveProgress(this.c, r[0], r[1]); } },
  ended() {
    const c = this.c, r = this.read(), d = (r && r[1]) || 0;
    if (!c) return;
    if (d) { this.last = [d, d]; saveProgress(c, d, d); }
    offerNext(c);
  },
  start(c, stage) {
    this.c = c; this.last = [0, 0];
    this.video = $("video", stage);
    const iframe = $("iframe", stage);
    if (iframe && /youtube\.com\/embed/.test(iframe.src)) {
      loadScript("https://www.youtube.com/iframe_api").then(() => waitFor(() => window.YT && window.YT.Player)).then(() => {
        if (this.c !== c || !iframe.isConnected) return;
        this.yt = new window.YT.Player(iframe, { events: { onStateChange: (e) => { if (e.data === 2) this.flush(); if (e.data === 0) this.ended(); } } });
      }).catch(() => {});
    }
    if (this.video) {
      this.video.addEventListener("pause", () => this.flush());
      this.video.addEventListener("ended", () => this.ended());
    }
    this.timer = setInterval(() => this.flush(), 5000);
    if (c.intro_end) this.skip = setInterval(() => {
      const r = this.read();
      $("#player-skip").classList.toggle("hidden", !(r && r[0] >= c.intro_start && r[0] < c.intro_end - 1));
    }, 400);
  },
  skipIntro() {
    if (!this.c) return;
    if (this.video) this.video.currentTime = this.c.intro_end; else this.yt?.seekTo?.(this.c.intro_end, true);
    $("#player-skip").classList.add("hidden");
  },
};
function waitFor(fn, ms = 8000) {
  return new Promise((res, rej) => { const t0 = Date.now(); (function loop() { if (fn()) return res(); if (Date.now() - t0 > ms) return rej(new Error("timeout")); setTimeout(loop, 100); })(); });
}

/* ---------------- viewer profiles ---------------- */
const AVATARS = {
  red: ["#e50914", "#5c0509", "😎"], blue: ["#2f7bff", "#0b2a66", "🤖"], green: ["#1fbf5b", "#0b4d24", "🐲"], yellow: ["#ffc21a", "#8a5a00", "😺"],
  purple: ["#9b4dff", "#36106b", "👾"], pink: ["#ff4fa3", "#6e0f3d", "🦄"], orange: ["#ff7a1a", "#6b2800", "🦊"], teal: ["#14c4c4", "#064848", "🐼"],
};
function avatarHTML(key, cls = "") {
  const [a, b, e] = AVATARS[key] || AVATARS.red;
  return `<span class="av ${cls}" style="background:linear-gradient(135deg,${a},${b})">${e}</span>`;
}
const vpKey = () => `manflix-vp-${state.user?.id}`;
async function loadViewerProfiles() {
  let { data, error } = await sb.from("viewer_profiles").select("*").order("created_at");
  if (error) { console.error(error); data = []; }
  if (!data.length) {
    const { data: made } = await sb.from("viewer_profiles").insert({ name: (state.profile?.username || "Me").slice(0, 20), avatar: "red" }).select();
    data = made || [];
  }
  state.vps = data;
}
async function loadMine() {
  if (!state.vp) { state.myList = new Set(); state.progress = new Map(); state.likes = new Set(); return; }
  const [{ data: list }, { data: pr }, { data: lk }] = await Promise.all([
    sb.from("my_list").select("content_id").eq("profile_id", state.vp.id),
    sb.from("watch_progress").select("*").eq("profile_id", state.vp.id),
    sb.from("title_likes").select("content_id").eq("profile_id", state.vp.id),
  ]);
  state.likes = new Set((lk || []).map((r) => r.content_id));
  state.myList = new Set((list || []).map((r) => r.content_id));
  state.progress = new Map((pr || []).map((r) => [r.content_id, r]));
}
function showWho(manage = false) {
  closePreview(); closePlayer();
  showWho.manage = manage;
  $("#who-title").textContent = manage ? t("Manage Profiles") : t("Who's watching?");
  $("#who-manage").textContent = manage ? t("Done") : t("Manage Profiles");
  $("#who-grid").classList.toggle("managing", manage);
  $("#who-grid").innerHTML = state.vps.map((p) => `<button type="button" class="who-item" data-vp="${p.id}">${avatarHTML(p.avatar, "big")}${manage ? '<span class="who-edit">✏</span>' : ""}<span class="who-name">${esc(p.name)}</span></button>`).join("")
    + (state.vps.length < 5 ? `<button type="button" class="who-item who-add" data-vp-add><span class="av big add">＋</span><span class="who-name">${t("Add Profile")}</span></button>` : "");
  show("who");
}
async function chooseProfile(id, withIntro = true) {
  const p = state.vps.find((x) => x.id === id);
  if (!p) return;
  state.vp = p;
  sessionStorage.setItem(vpKey(), p.id);
  if (withIntro) playIntro();
  await loadMine();
  show("browse"); renderBrowse(); route();
}
function renderProfileMenu() {
  const p = state.vp;
  if (!p) return;
  $("#avatar").innerHTML = avatarHTML(p.avatar, "nav");
  $("#pm-switch").innerHTML = state.vps.filter((x) => x.id !== p.id).map((x) => `<button type="button" data-vp-switch="${x.id}">${avatarHTML(x.avatar, "mini")}<span>${esc(x.name)}</span></button>`).join("");
  $("#pm-intro").textContent = introSound() ? t("🔊 Intro sound: On") : t("🔇 Intro sound: Off");
}
// profile editor
let pfEditing = null, pfAvatar = "red";
function openProfileEditor(p) {
  pfEditing = p || null;
  const f = $("#pf-form");
  f.reset(); $(".form-error", f).textContent = "";
  const used = new Set(state.vps.map((x) => x.avatar));
  pfAvatar = p ? p.avatar : Object.keys(AVATARS).find((k) => !used.has(k)) || "red";
  f.name.value = p ? p.name : "";
  $("#pf-title").textContent = p ? t("Edit Profile") : t("Add Profile");
  $("#pf-delete").classList.toggle("hidden", !p || state.vps.length < 2);
  renderPfAvatars();
  $("#pf").classList.remove("hidden");
  f.name.focus();
}
function renderPfAvatars() {
  $("#pf-preview").innerHTML = avatarHTML(pfAvatar, "big");
  $("#pf-avatars").innerHTML = Object.keys(AVATARS).map((k) => `<button type="button" class="pf-av ${k === pfAvatar ? "on" : ""}" data-pf-av="${k}" aria-label="${k}">${avatarHTML(k)}</button>`).join("");
}
$("#pf-avatars").addEventListener("click", (e) => { const b = e.target.closest("[data-pf-av]"); if (b) { pfAvatar = b.dataset.pfAv; renderPfAvatars(); } });
$("#pf-cancel").onclick = () => $("#pf").classList.add("hidden");
$("#pf-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, err = $(".form-error", f), btn = $("button[type=submit]", f);
  const name = f.name.value.trim();
  if (!name) return (err.textContent = t("Please enter a name"));
  if (state.vps.some((x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== pfEditing?.id)) return (err.textContent = t("You already have a profile with that name"));
  btn.disabled = true;
  try {
    const q = pfEditing
      ? sb.from("viewer_profiles").update({ name, avatar: pfAvatar }).eq("id", pfEditing.id).select()
      : sb.from("viewer_profiles").insert({ name, avatar: pfAvatar }).select();
    const { data, error } = await q;
    if (error) throw error;
    const row = data[0];
    if (pfEditing) state.vps = state.vps.map((x) => (x.id === row.id ? row : x)); else state.vps.push(row);
    if (state.vp && state.vp.id === row.id) state.vp = row;
    $("#pf").classList.add("hidden");
    showWho(showWho.manage);
  } catch (ex) {
    err.textContent = String(ex.message || "").includes("profile_limit") ? t("You can have up to 5 profiles") : t("Couldn't save the profile");
  } finally { btn.disabled = false; }
});
$("#pf-delete").onclick = async () => {
  const p = pfEditing;
  if (!p || !(await ask(t('Delete the profile "{name}"? Its My List and Continue Watching will be deleted too.', { name: p.name })))) return;
  const { error } = await sb.from("viewer_profiles").delete().eq("id", p.id);
  if (error) return toast(t("Couldn't delete the profile"), true);
  state.vps = state.vps.filter((x) => x.id !== p.id);
  if (state.vp?.id === p.id) { state.vp = null; sessionStorage.removeItem(vpKey()); }
  $("#pf").classList.add("hidden");
  showWho(true);
};
$("#who-grid").addEventListener("click", (e) => {
  if (e.target.closest("[data-vp-add]")) return openProfileEditor(null);
  const b = e.target.closest("[data-vp]");
  if (!b) return;
  const p = state.vps.find((x) => x.id === b.dataset.vp);
  if (showWho.manage) openProfileEditor(p); else chooseProfile(p.id);
});
$("#who-manage").onclick = () => showWho(!showWho.manage);
$("#pm-manage").onclick = () => { $("#profile").classList.remove("open"); showWho(true); };
$("#pm-intro").onclick = () => { localStorage.setItem("manflix-intro", introSound() ? "off" : "on"); renderProfileMenu(); };
$("#pm-switch").addEventListener("click", (e) => { const b = e.target.closest("[data-vp-switch]"); if (b) { $("#profile").classList.remove("open"); chooseProfile(b.dataset.vpSwitch); } });

/* ---------------- intro (animation + "ta-dum") ---------------- */
const introSound = () => localStorage.getItem("manflix-intro") !== "off";
function playIntro() {
  const el = $("#intro");
  $("#intro-word").innerHTML = "MANFLIX".split("").map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join("");
  el.classList.remove("hidden", "go"); void el.offsetWidth; el.classList.add("go");
  if (introSound()) taDum();
  clearTimeout(playIntro.t);
  const end = () => { el.classList.add("hidden"); el.classList.remove("go"); el.onclick = null; };
  el.onclick = end;
  playIntro.t = setTimeout(end, 3300);
}
function taDum() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = playIntro.ac || (playIntro.ac = new AC());
    if (ac.state === "suspended") ac.resume();
    const now = ac.currentTime + 0.05;
    const master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    const thump = (at, freq, len, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(freq * 2.2, at); o.frequency.exponentialRampToValueAtTime(freq, at + 0.12);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(master); o.start(at); o.stop(at + len + 0.05);
    };
    thump(now + 0.25, 55, 0.5, 0.9);          // "ta"
    thump(now + 0.62, 48, 1.4, 1.0);          // "DUM"
    // the swelling chord after the hit
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(180, now + 0.62); lp.frequency.exponentialRampToValueAtTime(2600, now + 1.9); lp.Q.value = 4;
    const cg = ac.createGain(); cg.gain.setValueAtTime(0.0001, now + 0.62); cg.gain.exponentialRampToValueAtTime(0.32, now + 1.5); cg.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);
    lp.connect(cg).connect(master);
    [55, 82.4, 110, 138.6, 164.8, 220].forEach((f, i) => {
      [-6, 6].forEach((det) => {
        const o = ac.createOscillator(); o.type = i < 2 ? "sawtooth" : "triangle"; o.frequency.value = f; o.detune.value = det;
        o.connect(lp); o.start(now + 0.62); o.stop(now + 3.2);
      });
    });
  } catch (e) { console.warn("intro sound", e); }
}

/* ---------------- hover previews (desktop) ---------------- */
const canHover = matchMedia("(hover: hover) and (pointer: fine)");
let hcTimer = null, hcMediaTimer = null, hcFor = null;
function previewSource(c) {
  if (hasTrailer(c)) return { trailer: true };
  if (!soon(c) && c.kind !== "live" && (c.video_url || c.video_path)) return { trailer: false };
  return null;
}
function openPreview(card) {
  const id = card.dataset.info || card.dataset.play || card.dataset.trailer;
  const c = byId(id);
  if (!c || !card.isConnected) return;
  const r = card.getBoundingClientRect();
  if (r.width < 60) return;
  hcFor = card;
  const hc = $("#hover-card");
  const w = Math.min(Math.max(r.width * 1.45, 300), innerWidth - 16), mh = (w * 9) / 16;
  const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
  const top = Math.max(70, r.top + r.height / 2 - mh / 2 - 10);
  const inList = state.myList.has(c.id), poster = posterOf(c);
  hc.style.cssText = `left:${left}px;top:${top}px;width:${w}px;--ox:${((r.left + r.width / 2 - left) / w) * 100}%`;
  hc.innerHTML = `<div class="hc-media" data-info="${c.id}" style="${poster ? `background-image:url('${cssUrl(poster)}')` : ""}">${poster ? "" : `<div class="ph">${esc(c.title)}</div>`}<span class="card-logo">M</span>${soon(c) ? '<span class="badge-soon static hc-soon">COMING SOON</span>' : ""}</div>
    <div class="hc-body">
      <div class="hc-actions">
        ${soon(c) ? `<button class="round white" data-mylist="${c.id}" data-soon="1" title="${t("🔔 Remind Me")}">${inList ? "✓" : "🔔"}</button>`
          : `<button class="round white" data-play="${c.id}" title="${t("Play")}">▶</button><button class="round" data-mylist="${c.id}" title="${inList ? t("Remove from My List") : t("Add to My List")}">${inList ? "✓" : "＋"}</button>`}
        ${hasTrailer(c) ? `<button class="round" data-trailer="${c.id}" title="${esc(trailerName(c))}">🎞</button>` : ""}
        ${likeBtn(c)}
        <button class="round hc-more" data-info="${c.id}" title="${t("ⓘ More Info")}">⌄</button>
      </div>
      <div class="hc-title">${esc(c.title)}</div>
      <div class="meta">${liveNow(c) ? '<span class="badge-live" style="position:static">LIVE</span>' : soon(c) ? `<span class="hc-date">${esc(soonText(c))}</span>` : `${matchHTML(c)}`}
        ${c.age_rating ? `<span class="age">${esc(c.age_rating)}</span>` : ""}${lenText(c) ? `<span>${esc(lenText(c))}</span>` : ""}<span class="hd">HD</span></div>
      ${resumable(c) ? `<div class="hc-prog"><div class="card-progress"><i style="width:${pct(c)}%"></i></div><span>${esc(leftLabel(c))}</span></div>` : ""}
      <div class="hc-tags">${originOf(c) ? `🔀 ${esc(t("Spin-off of {title}", { title: originOf(c).title }))} • ` : ""}${esc(kindName(c.kind))} • ${esc(catName(c.category))}</div>
    </div>`;
  hc.classList.remove("hidden", "in"); void hc.offsetWidth; hc.classList.add("in");
  clearTimeout(hcMediaTimer);
  const ps = previewSource(c);
  if (ps) hcMediaTimer = setTimeout(() => mountPreviewMedia(c, ps.trailer), 700);
}
async function mountPreviewMedia(c, trailer) {
  const media = $("#hover-card .hc-media");
  if (!media || $("#hover-card").classList.contains("hidden")) return;
  let src;
  try { src = await sourceOf(c, trailer); } catch { return; }
  if (!src || !media.isConnected) return;
  if (src.yt) {
    media.insertAdjacentHTML("beforeend", `<iframe class="hc-vid auto-vid" src="${ytPreviewSrc(src.yt, trailer ? 0 : 20)}" title="" tabindex="-1" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe>`);
  } else if (src.type === "video") {
    media.insertAdjacentHTML("beforeend", `<video class="hc-vid" muted autoplay loop playsinline src="${esc(src.src)}"></video>`);
  } else return;
  const v = $(".hc-vid", media);
  if (!v) return;
  if (src.yt) v.addEventListener("load", () => { try { v.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1 }), "*"); } catch {} });
  else v.addEventListener("playing", () => v.classList.add("on"), { once: true });
}
// show a YouTube preview only once it is really playing (until then the poster stays)
window.addEventListener("message", (e) => {
  if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
  let d; try { d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return; }
  const v = $$("iframe.auto-vid").find((x) => x.contentWindow === e.source);
  if (!v || !d) return;
  if (d.event === "onReady") { ytCmd(v, "mute"); ytCmd(v, "playVideo"); }
  const playing = (d.event === "onStateChange" && d.info === 1) || (d.event === "infoDelivery" && d.info && d.info.playerState === 1);
  if (!playing) return;
  v.classList.add("on");
  if (v.classList.contains("hero-vid")) $("#hero").classList.add("playing");
});
function closePreview() {
  clearTimeout(hcTimer); clearTimeout(hcMediaTimer);
  const hc = $("#hover-card");
  if (!hc || hc.classList.contains("hidden")) return;
  hc.classList.add("hidden"); hc.classList.remove("in"); hc.innerHTML = ""; hcFor = null;
}
document.addEventListener("mouseover", (e) => {
  if (!canHover.matches || state.guest) return;
  const card = e.target.closest(".row-track .card, .tp-grid .card");
  if (card && card !== hcFor) {
    clearTimeout(hcTimer);
    hcTimer = setTimeout(() => openPreview(card), 550);
  } else if (!card && !e.target.closest("#hover-card")) {
    clearTimeout(hcTimer);
    if (hcFor) closePreview();
  }
});
$("#hover-card").addEventListener("mouseleave", closePreview);
window.addEventListener("scroll", () => { if (hcFor) closePreview(); }, { passive: true });
document.addEventListener("scroll", (e) => { if (hcFor && e.target.classList && e.target.classList.contains("row-track")) closePreview(); }, true);

/* ---------------- auth ---------------- */
async function loadProfile() {
  const { data, error } = await sb.from("profiles").select("*").eq("id", state.user.id).maybeSingle();
  if (error) console.error(error);
  state.profile = data;
}

$("#signup-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, err = $(".form-error", f), btn = $("button[type=submit]", f);
  const username = f.username.value.trim(), email = f.email.value.trim(), password = f.password.value;
  err.textContent = "";
  if (username.length < 2) return (err.textContent = t("Username must be at least 2 characters"));
  if (!/^\S+@\S+\.\S+$/.test(email)) return (err.textContent = t("Please enter a valid email address"));
  if (password.length < 6) return (err.textContent = t("Password must be at least 6 characters"));
  if (!f.terms.checked) return (err.textContent = t("You must accept the Terms of Use and Privacy Policy to sign up"));
  btn.disabled = true;
  try {
    const { data: free, error: e1 } = await sb.rpc("username_available", { name: username });
    if (e1) throw e1;
    if (!free) throw new Error(t("That username is taken or reserved – please choose another"));
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: { data: { username, accepted_terms: true }, ...(location.protocol.startsWith("http") ? { emailRedirectTo: location.origin + location.pathname } : {}) },
    });
    if (error) throw error;
    if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error(t("This email is already registered. Try signing in."));
    if (!data.session) authView("confirm");
    f.reset(); resetEyes(f);
  } catch (ex) {
    err.textContent = translateErr(ex.message);
  } finally { btn.disabled = false; }
});

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, err = $(".form-error", f), btn = $("button[type=submit]", f);
  const identifier = f.identifier.value.trim(), password = f.password.value;
  err.textContent = "";
  if (!identifier || !password) return (err.textContent = t("Please enter your username/email and password"));
  btn.disabled = true;
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
      body: JSON.stringify({ identifier, password }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || "login_failed");
    const { error } = await sb.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
    if (error) throw error;
    f.reset(); resetEyes(f);
  } catch (ex) {
    err.textContent = translateErr(ex.message);
  } finally { btn.disabled = false; }
});

function resetEyes(f) { $$(".eye", f).forEach((b) => { b.classList.remove("on"); b.parentElement.querySelector("input").type = "password"; }); }

function translateErr(m = "") {
  const s = m.toLowerCase();
  if (s.includes("invalid_credentials") || s.includes("invalid login")) return t("Incorrect username/email or password");
  if (s.includes("email_not_confirmed") || s.includes("not confirmed")) return t("Please confirm your email before signing in – check your inbox");
  if (s.includes("already registered")) return t("This email is already registered. Try signing in.");
  if (s.includes("sending confirmation") || s.includes("email rate")) return t("We couldn't send the confirmation email (email limit reached). Please try again later.");
  if (s.includes("rate limit") || s.includes("security purposes")) return t("Too many attempts. Please try again in a minute.");
  if (s.includes("database error")) return t("That username is taken or not allowed");
  if (s.includes("password")) return t("Password is too weak – try a longer one");
  return m || t("Something went wrong, please try again");
}

$("#logout-btn").addEventListener("click", () => sb.auth.signOut());

/* ---------------- data ---------------- */
async function loadContent() {
  const { data, error } = await sb.from("content").select("*").order("created_at", { ascending: false });
  if (error) { toast(t("Couldn't load content"), true); console.error(error); return; }
  setContent(data);
}
function subscribeRealtime() {
  if (state.channel) return;
  state.channel = sb.channel("content-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "content" }, async () => {
      await loadContent();
      if (!$("#admin").classList.contains("hidden")) renderAdmin();
      refreshViews();
    })
    .subscribe();
}

/* ---------------- browse ---------------- */
function filtered() {
  let list = state.content;
  if (state.tab === "mylist") list = list.filter((c) => state.myList.has(c.id));
  else if (state.tab !== "home" && state.tab !== "new") list = list.filter((c) => c.kind === state.tab);
  if (state.query) {
    const q = state.query.toLowerCase();
    list = list.filter((c) => [c.title, c.description, c.category, c.cast_names, originOf(c)?.title, ...epsOf(c).map((e) => e.title)].some((v) => (v || "").toLowerCase().includes(q)));
  }
  return list;
}

function renderBrowse() {
  const p = state.profile;
  renderProfileMenu();
  $("#pm-name").textContent = state.vp ? state.vp.name : p?.username || "";
  $("#pm-role").textContent = (p?.is_admin ? t("👑 MANFLIX Admin") : t("Active member")) + (state.vps.length > 1 ? " · " + p?.username : "");
  $("#admin-btn").classList.toggle("hidden", !p?.is_admin);
  $("#nav").classList.toggle("has-live", state.content.some(liveNow));
  $$(".nav-links li").forEach((li) => li.classList.toggle("active", li.dataset.tab === state.tab));

  const list = filtered();
  const rows = $("#rows");
  rows.innerHTML = "";
  const hot = state.tab === "new" && !state.query;
  $("#browse").classList.toggle("on-hot", hot);
  if (hot) { renderHero(null); return renderHot(rows); }

  // hero
  const live = list.find(liveNow);
  const hero = live || list.find((c) => c.featured) || list[0];
  renderHero(hero);

  if (!list.length) {
    rows.innerHTML = `<div class="empty-state">${
      state.query ? `<h2>${t('No results for "{q}"', { q: esc(state.query) })}</h2>`
      : state.tab === "mylist" ? `<h2>${t("Your list is empty")}</h2><p>${t("Tap ＋ on any title to add it here.")}</p>`
      : `<h2>${t("Nothing here yet")}</h2><p>${p?.is_admin ? t("Click ⚙ Admin to upload your first movie, video or live stream.") : t("Man Studio is preparing new content – check back soon!")}</p>`
    }</div>`;
    return;
  }

  if (state.query || state.tab === "mylist") {
    addRow(rows, state.query ? t("Search results") : t("My List"), list);
    return;
  }

  if (state.tab === "home" && Date.now() < NY.end) { rows.insertAdjacentHTML("beforeend", '<section class="ny"></section>'); nyTick(); }
  const lives = list.filter(liveNow);
  if (lives.length) addRow(rows, t("🔴 Live Now"), lives);
  const cont = state.tab === "home" ? continueList(list) : [];
  if (cont.length) addRow(rows, t("Continue Watching for {name}", { name: state.vp?.name || "" }), cont, false, false, true);
  const upcoming = list.filter(soon).sort((a, b) => (a.release_date || "9999").localeCompare(b.release_date || "9999"));
  if (upcoming.length) addRow(rows, t("⏳ Coming Soon to MANFLIX"), upcoming);
  if (state.tab === "home") {
    const b = becauseWatched();
    if (b) addRow(rows, t("Because you watched {title}", { title: b.title }), b.items);
    state.content.filter((c) => !originOf(c) && spinoffsOf(c).length).forEach((c) => addRow(rows, t("🔀 The {title} Universe", { title: c.title }), universe(c)));
  }
  const trailers = list.filter(hasTrailer).sort((a, b) => (soon(b) - soon(a)) || (b.created_at || "").localeCompare(a.created_at || ""));
  if (trailers.length && state.tab === "home") addRow(rows, t("🎞 Trailers & Teasers"), trailers, false, true);
  const avail = list.filter((c) => !soon(c));
  if (state.tab === "home") {
    const top = top10();
    if (top.length) addRow(rows, t("Top 10 on MANFLIX Today"), top, true);
    const loved = avail.filter((c) => c.likes > 0).sort((a, b) => b.likes - a.likes).slice(0, 20);
    if (loved.length >= 2) addRow(rows, t("👍 Most Loved on MANFLIX"), loved);
    addRow(rows, t("New on MANFLIX"), avail.slice(0, 20));
    const shows = avail.filter((c) => c.kind === "series");
    if (shows.length) addRow(rows, t("Series"), shows);
    const movies = avail.filter((c) => c.kind === "movie"), vids = avail.filter((c) => c.kind === "video");
    if (movies.length) addRow(rows, t("Movies"), movies);
    if (vids.length) addRow(rows, t("Videos"), vids);
    const pastLive = avail.filter((c) => c.kind === "live" && !c.is_live);
    if (pastLive.length) addRow(rows, t("Past Streams"), pastLive);
  }
  const cats = {};
  avail.forEach((c) => { const k = (c.category || "General").trim(); (cats[k] ||= []).push(c); });
  Object.entries(cats).forEach(([cat, items]) => {
    if (state.tab !== "home" || Object.keys(cats).length > 1) addRow(rows, catName(cat), items);
  });
  if (state.tab !== "home" && !rows.children.length) addRow(rows, kindName(state.tab), avail);
}

function becauseWatched() {
  const seen = [...state.progress.values()].sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""));
  for (const p of seen) {
    let x = byId(p.content_id); if (x && x.kind === "episode") x = seriesOf(x);
    if (!x) continue;
    const uni = universe(x), items = state.content.filter((c) => c.id !== x.id && !soon(c) && (uni.includes(c) || c.category === x.category))
      .sort((a, b) => uni.includes(b) - uni.includes(a) || b.views - a.views).slice(0, 15);
    if (items.length >= 2) return { title: x.title, items };
  }
  return null;
}
// the "New & Hot" tab: what is coming, with dates, then what just came out
function renderHot(rows) {
  const when = (c) => releaseAt(c)?.getTime() ?? Infinity;
  const up = state.content.filter(soon).sort((a, b) => (when(a) === when(b) ? 0 : when(a) - when(b)));
  const fresh = state.content.filter(isNew);
  const day = (c, o) => releaseAt(c).toLocaleDateString(loc(), { timeZone: tzOf(c), ...o });
  rows.innerHTML = `<section class="hot"><h2>${t("⏳ Coming Soon")}</h2>${up.map((c) => `<article class="hot-item">
      <div class="hot-date">${releaseAt(c) ? `<small>${esc(day(c, { month: "short" }))}</small><b>${esc(day(c, { day: "numeric" }))}</b><small>${esc(day(c, { year: "numeric" }))}</small>` : `<b class="q">?</b><small>${t("Soon")}</small>`}</div>
      <div class="hot-media" data-info="${c.id}">${thumbHTML(c)}</div>
      <div class="hot-body"><h3 data-info="${c.id}">${esc(c.title)}</h3><div class="soon-date">${esc(soonText(c))}</div><p>${esc(c.description)}</p>
        <div class="hero-actions">${primaryBtn(c)}${trailerBtn(c)}</div></div></article>`).join("") || `<p class="hint">${t("Nothing on the way right now.")}</p>`}</section>`;
  if (fresh.length) addRow(rows, t("🆕 Just Arrived"), fresh);
  const top = top10(); if (top.length) addRow(rows, t("Top 10 on MANFLIX Today"), top, true);
}

function renderHero(c) {
  const h = $("#hero");
  state.hero = c || null;
  if (!c) {
    stopHero(); h.dataset.id = "";
    h.className = "hero empty";
    h.style.backgroundImage = "";
    h.innerHTML = `<div class="hero-content"><div class="hero-badge"><b>M</b> MAN STUDIO</div><h1>${t("Welcome to MANFLIX")}</h1><p>${t("The home of every Man Studio movie, video and live stream.")}</p></div>`;
    return;
  }
  // keep a banner video that is already playing for this title
  if (h.dataset.id !== c.id) stopHero();
  h.dataset.id = c.id;
  h.classList.add("hero"); h.classList.remove("empty");
  h.style.backgroundImage = posterOf(c) ? `url("${cssUrl(posterOf(c))}")` : "radial-gradient(ellipse at 70% 30%, rgba(229,9,20,.45), transparent 60%), #000";
  const content = `<div class="hero-content">
    <div class="hero-badge"><b>M</b> ${liveNow(c) ? '<span class="badge-live" style="position:static">LIVE</span>' : soon(c) ? '<span class="badge-soon static">COMING SOON</span>' : esc(kindName(c.kind)).toUpperCase()}</div>
    <h1>${esc(c.title)}</h1>${rankHTML(c)}${soon(c) ? `<div class="soon-date">${esc(soonText(c))}</div>${countdownHTML(c)}` : ""}
    <p>${esc(c.description)}</p>
    <div class="hero-actions">
      ${primaryBtn(c)}
      ${trailerBtn(c)}
      <button class="btn btn-gray" data-info="${c.id}">${t("ⓘ More Info")}</button>
      ${state.tab === "home" ? `<button class="round" data-surprise title="${t("Surprise me")}" aria-label="${t("Surprise me")}">🎲</button>` : ""}
    </div></div>`;
  const old = $(".hero-content", h);
  if (old && $(".hero-media", h)) old.outerHTML = content; else { h.innerHTML = content; startHero(c); }
}

function cardInner(c) {
  return `${thumbHTML(c)}<span class="card-logo">M</span>${liveNow(c) ? '<span class="badge-live">LIVE</span>' : ""}${soon(c) ? '<span class="badge-soon">COMING SOON</span>' : ""}
         <div class="card-info"><b>${esc(c.title)}</b>${soon(c) ? `<small>${esc(soonText(c))}</small>` : resumable(c) ? `<small>${esc(leftLabel(c))}</small>` : `<small>${esc(kindName(c.kind))}</small> ${lenText(c) ? "· " + esc(lenText(c)) : ""}`}</div>${progressBar(c)}`;
}
function addRow(parent, title, items, top10 = false, trailers = false, resume = false) {
  if (!items.length) return;
  const row = document.createElement("section");
  row.className = "row" + (top10 ? " top10" : "") + (trailers ? " trailers" : "") + (resume ? " resume" : "");
  row.innerHTML = `<h3>${esc(title)}</h3><div class="row-wrap">
    <button class="row-arrow prev" aria-label="${t("Previous")}">‹</button>
    <div class="row-track"></div>
    <button class="row-arrow next" aria-label="${t("Next")}">›</button></div>`;
  const track = $(".row-track", row);
  items.forEach((c, i) => {
    const card = document.createElement("div");
    card.className = "card";
    if (trailers) card.dataset.trailer = c.id; else if (resume) card.dataset.play = c.id; else card.dataset.info = c.id;
    card.innerHTML = trailers
      ? `${thumbHTML(c)}<span class="card-logo">M</span><span class="card-play">▶</span><span class="badge-trailer">${esc(trailerName(c).toUpperCase())}${clips(c).length > 1 ? ` +${clips(c).length - 1}` : ""}</span>
         <div class="card-info"><b>${esc(c.title)}</b><small>${esc(trailerName(c))}${soon(c) ? " · " + esc(soonText(c)) : ""}</small></div>`
      : top10
      ? `<div class="num">${i + 1}</div><div class="poster">${thumbHTML(c)}</div>`
      : cardInner(c);
    track.appendChild(card);
  });
  const step = () => track.clientWidth * 0.85;
  $(".prev", row).onclick = () => track.scrollBy({ left: rtl() ? step() : -step() });
  $(".next", row).onclick = () => track.scrollBy({ left: rtl() ? -step() : step() });
  parent.appendChild(row);
}

/* ---------------- title page ---------------- */
/* ---------------- title pages (#/title/<name>-<id>) ---------------- */
const slugOf = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 40);
function titleHash(c) { const sl = slugOf(c.title); return `#/title/${sl ? sl + "-" : ""}${c.id.slice(-8)}`; }
function titleLink(c) { return location.origin + location.pathname + titleHash(c); }
function routeId() { const m = decodeURIComponent(location.hash).match(/^#\/title\/(?:.*-)?([0-9a-f]{8})$/i); return m ? m[1].toLowerCase() : null; }
const titleOpen = () => !$("#title-page").classList.contains("hidden");

function goTitle(id) {
  let c = byId(id);
  if (c && c.kind === "episode") c = seriesOf(c);
  if (!c) return;
  if (!titleOpen()) goTitle.scroll = scrollY;
  goTitle.inApp = true;
  if (location.hash === titleHash(c)) renderTitlePage(c, true); else location.hash = titleHash(c);
}
function route() {
  if (!state.user) {
    if (!state.guest) { if (routeId()) enterGuest(); return; }
    if (!findRoute()) { exitGuest(); show("landing"); authView("hero"); renderFree(); return; }
  } else if (!state.vp) return;
  const c = findRoute();
  if (c) { if ($("#browse").classList.contains("hidden")) show("browse"); renderTitlePage(c, true); }
  else if (titleOpen()) closeTitlePage();
}
window.addEventListener("hashchange", route);
function leaveTitlePage() {
  if (goTitle.inApp && history.length > 1) { goTitle.inApp = false; history.back(); return; }
  history.pushState("", "", location.pathname + location.search);
  route();
}
function closeTitlePage() {
  const page = $("#title-page");
  stopInline(page);
  page.classList.add("hidden"); page.innerHTML = ""; page.dataset.id = "";
  $("#browse").classList.remove("on-title");
  document.title = "MANFLIX";
  window.scrollTo(0, goTitle.scroll || 0); goTitle.scroll = 0;
  if (state.vp && state.hero) startHero(state.hero);
}
function related(c) {
  const score = (x) => (x.category === c.category ? 2 : 0) + (x.kind === c.kind ? 1 : 0);
  const uni = universe(c); // those have their own section
  return state.content.filter((x) => !uni.includes(x))
    .sort((x, y) => score(y) - score(x) || (y.views || 0) - (x.views || 0)).slice(0, 12);
}
function renderTitlePage(c, fresh = false) {
  const page = $("#title-page");
  const same = page.dataset.id === c.id && titleOpen();
  stopInline(page);
  page.dataset.id = c.id;
  $("#browse").classList.add("on-title");
  page.classList.remove("hidden");
  document.title = `${c.title} – MANFLIX`;
  const inList = state.myList.has(c.id), poster = posterOf(c), more = related(c), from = originOf(c), uni = universe(c).filter((x) => x.id !== c.id), cl = clips(c), cast = castOf(c);
  const bg = poster ? `background-image:url('${cssUrl(poster)}')` : "";
  const facts = [
    [t("Type"), kindName(c.kind)], [t("Category"), catName(c.category)],
    c.year && [t("Year"), c.year], c.age_rating && [t("Age rating"), c.age_rating],
    c.kind === "series" ? [t("Seasons"), new Set(epsOf(c).map((e) => e.season)).size] : c.duration && [t("Duration"), c.duration],
    c.kind === "series" && [t("Episodes"), epsOf(c).length],
    soon(c) && [t("Release"), releaseAt(c) ? relText(c) : t("Coming soon")],
    from && [t("Spin-off of"), from.title],
    [t("Produced by"), "Man Studio"], !soon(c) && [t("Views"), (c.views || 0).toLocaleString(loc())],
    !soon(c) && [t("Likes"), (c.likes || 0).toLocaleString(loc())],
  ].filter(Boolean);
  page.innerHTML = `
    <section class="tp-hero">
      <div class="tp-bg" style="${bg}"></div>
      <div class="tp-in">
        <button class="tp-back" data-tp-back>${state.guest ? t("← MANFLIX home") : t("← Back to browsing")}</button>
        <div class="tp-kind"><span class="tp-m">M</span>${esc(kindName(c.kind).toUpperCase())}</div>
        <h1>${esc(c.title)}</h1>
        ${from ? `<button type="button" class="spin-link" data-info="${from.id}">🔀 ${esc(t("Spin-off of {title}", { title: from.title }))}</button>` : ""}
        ${rankHTML(c)}
        <div class="meta">${liveNow(c) ? '<span class="badge-live" style="position:static">LIVE</span>' : soon(c) ? '<span class="badge-soon static">COMING SOON</span>' : matchHTML(c)}
          ${c.year ? `<span>${esc(c.year)}</span>` : ""}${c.age_rating ? `<span class="age">${esc(c.age_rating)}</span>` : ""}
          ${lenText(c) ? `<span>${esc(lenText(c))}</span>` : ""}<span class="hd">HD</span></div>
        ${soon(c) ? `<div class="soon-date">⏳ ${esc(soonText(c))}</div>${countdownHTML(c)}` : ""}
        ${state.guest && c.free ? `<p class="tp-free">${t("🔓 No account needed to watch")}</p>` : ""}
        ${resumable(c) ? `<div class="tp-prog"><div class="card-progress"><i style="width:${pct(c)}%"></i></div><span>${esc(leftLabel(c))}</span></div>` : ""}
        <p class="tp-desc">${esc(c.description) || t("No description.")}</p>
        ${cast.length ? `<p class="tp-cast"><span>${t("Cast & creators:")}</span> ${cast.map((n) => state.guest ? `<bdi>${esc(n)}</bdi>` : `<button type="button" data-person="${esc(n)}">${esc(n)}</button>`).join(", ")}</p>` : ""}
        <div class="hero-actions">
          ${primaryBtn(c)}
          ${resumable(c) ? `<button class="btn btn-gray" data-restart="${c.id}">${t("↺ Start over")}</button>` : ""}
          ${trailerBtn(c)}
          ${soon(c) || state.guest ? "" : `<button class="round" data-mylist="${c.id}" title="${inList ? t("Remove from My List") : t("Add to My List")}">${inList ? "✓" : "＋"}</button>`}
          ${likeBtn(c)}
          <button class="round" data-share="${c.id}" title="${t("Share")}" aria-label="${t("Share")}">🔗</button>
        </div>
      </div>
      ${poster ? `<div class="tp-poster" style="${bg}"></div>` : ""}
    </section>
    ${c.kind === "series" ? episodesHTML(c) : ""}
    ${cl.length ? `<section class="tp-section"><h3>${cl.length > 1 ? t("🎞 Trailers & Teasers") : "🎞 " + esc(clipName(c))}</h3>
      <div class="tp-trailer" id="tp-trailer"><button class="tp-cover" data-inline="${c.id}" style="${bg}" aria-label="${esc(t("Play {name}", { name: clipName(c) }))}"><span>▶</span><b>${esc(t("Play {name}", { name: clipName(c) }))}</b></button></div>
      <a class="tp-ext hidden" id="tp-ext" target="_blank" rel="noopener">${t("▶ Not loading? Open on YouTube")}</a>
      ${cl.length > 1 ? `<div class="clip-list">${cl.map((k, i) => { const p = clipPoster(c, i); return `<button type="button" class="clip ${i ? "" : "on"}" data-inline="${c.id}" data-clip="${i}"><span class="clip-img" style="${p ? `background-image:url('${cssUrl(p)}')` : ""}"><i>▶</i></span><b>${esc(clipName(c, i))}</b></button>`; }).join("")}</div>` : ""}</section>` : ""}
    ${uni.length ? `<section class="tp-section" id="tp-uni"><h3>${t("🔀 The {title} Universe", { title: esc(universeRoot(c).title) })}</h3><div class="tp-grid">${uni.map((x) => `<div class="card" data-info="${x.id}">${cardInner(x)}<span class="badge-uni">${originOf(x) ? t("SPIN-OFF") : t("THE ORIGINAL")}</span></div>`).join("")}</div></section>` : ""}
    <section class="tp-section"><h3>${t("About {title}", { title: esc(c.title) })}</h3>
      <dl class="tp-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>
    ${more.length ? `<section class="tp-section"><h3>${t("More Like This")}</h3><div class="tp-grid">${more.map((x) => `<div class="card" data-info="${x.id}">${cardInner(x)}</div>`).join("")}</div></section>` : ""}`;
  if (fresh && !same) window.scrollTo(0, 0);
}
function stopInline(root) {
  const st = $("#tp-trailer", root);
  if (st && st._hls) { st._hls.destroy(); st._hls = null; }
}
async function playInline(id, i = 0) {
  const c = byId(id), stage = $("#tp-trailer");
  if (!c || !stage || !clips(c)[i]) return;
  const my = (playInline.n = (playInline.n || 0) + 1);
  stopInline(document);
  $$(".clip").forEach((b) => b.classList.toggle("on", +b.dataset.clip === i));
  if (stage.getBoundingClientRect().top < 60) stage.scrollIntoView({ block: "center", behavior: "smooth" });
  stage.innerHTML = `<p class="player-msg">${t("Loading...")}</p>`;
  let src = null;
  try { src = await sourceOf(c, { i }); } catch { src = null; }
  if (my !== playInline.n || !stage.isConnected) return; // another clip was picked while loading
  if (!src) { stage.innerHTML = `<p class="player-msg">${t("Couldn't load the video.")}</p>`; return; }
  const ext = $("#tp-ext");
  ext.classList.toggle("hidden", !src.yt);
  if (src.yt) ext.href = `https://www.youtube.com/watch?v=${src.yt}`;
  await mountSource(stage, src, `${c.title} – ${clipName(c, i)}`);
}
async function shareTitle(id) {
  const c = byId(id);
  if (!c) return;
  const url = titleLink(c);
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: `${c.title} – MANFLIX`, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); toast(t("🔗 Link copied – share it with friends")); }
  catch { prompt(t("Copy this link:"), url); }
}

async function toggleMyList(id, btn) {
  const has = state.myList.has(id);
  if (!state.vp) return;
  const q = has ? sb.from("my_list").delete().eq("content_id", id).eq("profile_id", state.vp.id) : sb.from("my_list").insert({ content_id: id, profile_id: state.vp.id });
  const { error } = await q;
  if (error) return toast(t("Couldn't update your list"), true);
  has ? state.myList.delete(id) : state.myList.add(id);
  if (btn) btn.textContent = btn.dataset.soon ? (has ? t("🔔 Remind Me") : t("✓ Saved to My List")) : has ? "＋" : "✓";
  toast(has ? t("Removed from My List") : btn?.dataset.soon ? t("🔔 Saved! You'll find it in My List when it's out") : t("Added to My List"));
  if (state.tab === "mylist") renderBrowse();
}

/* ---------------- player ---------------- */
// Returns { id, start, live } for any YouTube link, or null
function ytInfo(url) {
  try {
    const u = new URL(String(url).trim());
    const host = u.hostname.replace(/^(www|m|music)\./, "");
    let id = null, live = false;
    if (host === "youtu.be") id = u.pathname.split("/")[1];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v");
      const m = u.pathname.match(/^\/(live|shorts|embed|v)\/([^/?#]+)/);
      if (m) { id = m[2]; live = m[1] === "live"; }
    }
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    const t = u.searchParams.get("t") || u.searchParams.get("start") || "";
    const mm = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    const start = mm ? (+(mm[1] || 0)) * 3600 + (+(mm[2] || 0)) * 60 + (+(mm[3] || 0)) : 0;
    return { id, start, live };
  } catch { return null; }
}
const ytThumb = (id, q = "hqdefault") => `https://i.ytimg.com/vi/${id}/${q}.jpg`;

function parseSource(url) {
  try {
    const yt = ytInfo(url);
    if (yt) {
      const q = new URLSearchParams({ autoplay: "1", rel: "0", modestbranding: "1", playsinline: "1", hl: window.I18N ? window.I18N.lang : "en", cc_lang_pref: window.I18N ? window.I18N.lang : "en" });
      if (yt.start) q.set("start", yt.start);
      if (location.protocol.startsWith("http")) q.set("origin", location.origin);
      return { type: "iframe", yt: yt.id, src: `https://www.youtube.com/embed/${yt.id}?${q}` };
    }
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host.endsWith("twitch.tv")) {
      const ch = u.pathname.split("/").filter(Boolean)[0];
      return { type: "iframe", src: `https://player.twitch.tv/?channel=${encodeURIComponent(ch)}&parent=${location.hostname || "localhost"}&autoplay=true` };
    }
    if (host.endsWith("vimeo.com")) {
      const id = u.pathname.split("/").filter(Boolean).pop();
      return { type: "iframe", src: `https://player.vimeo.com/video/${id}?autoplay=1` };
    }
    if (/\.m3u8($|\?)/i.test(u.pathname + u.search)) return { type: "hls", src: url };
    return { type: "video", src: url };
  } catch { return null; }
}

async function play(id, trailer = false, fromStart = false) {
  closePreview(); cancelNext();
  let c = byId(id);
  if (!c) return;
  if (state.guest && !trailer) {
    if (!c.free) return;
    // the page may have been open since before the premiere: ask for the video's address now
    const { data } = soon(c) ? {} : await sb.rpc("public_titles");
    const now = data && data.find((x) => x.id === id);
    if (now) c = Object.assign(c, now);
  }
  if (!trailer && !soon(c) && c.kind === "series") {
    c = currentEp(c);
    if (!c) return toast(t("The first episodes are on their way."));
  }
  if (trailer && !hasTrailer(c)) return;
  if (!trailer && soon(c)) return toast(t("⏳ {when} – not available to watch yet", { when: soonText(c) }));
  const my = (play.n = (play.n || 0) + 1);
  tracker.stop(); stopHero();
  const stage = $("#player-stage");
  stage.innerHTML = `<p class="player-msg">${t("Loading...")}</p>`;
  $("#player-ext").classList.add("hidden");
  const show_ = c.kind === "episode" ? seriesOf(c) : null, next = c.kind === "episode" ? nextAfter(c) : null;
  $("#player-title").textContent = trailer ? `${c.title} – ${clipName(c, trailer.i || 0)}` : show_ ? `${show_.title} · ${epCode(c)} · ${c.title}` : c.title;
  $("#player-next").classList.toggle("hidden", !next);
  $("#player-next").dataset.nextPlay = next ? next.id : "";
  $("#player").classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (!trailer && !state.guest) sb.rpc("add_view", { cid: c.id });

  let src = null;
  try { src = await sourceOf(c, trailer); } catch { stage.innerHTML = `<p class="player-msg">${t("Couldn't load the video.")}</p>`; return; }
  if (my !== play.n) return; // closed or switched while loading
  const track = !trailer && !state.guest && c.kind !== "live" && src && src.type !== "hls";
  const resumeAt = track && !fromStart && resumable(c) ? Math.floor(prog(c).position) : 0;
  if (src && src.yt && track) {
    const u = new URL(src.src);
    u.searchParams.set("enablejsapi", "1");
    if (resumeAt) u.searchParams.set("start", resumeAt);
    src = { ...src, src: u.toString() };
  }

  if (!src) { stage.innerHTML = `<p class="player-msg">${c.kind === "live" ? t("The stream hasn't started yet – check back soon!") : t("This title doesn't have a video yet.")}</p>`; return; }

  const ext = $("#player-ext");
  ext.classList.toggle("hidden", !src.yt);
  if (src.yt) ext.href = `https://www.youtube.com/watch?v=${src.yt}`;
  await mountSource(stage, src, c.title);
  if (track) {
    const v = $("video", stage);
    if (v && resumeAt) v.addEventListener("loadedmetadata", () => { v.currentTime = resumeAt; }, { once: true });
    if (resumeAt) toast(t("Resuming from {time}", { time: fmtClock(resumeAt) }));
    tracker.start(c, stage);
  }
}
async function sourceOf(c, trailer) {
  const k = trailer ? clips(c)[trailer.i || 0] || {} : null;
  const path = k ? k.path : c.video_path, link = k ? k.url : c.video_url;
  if (path) {
    const { data, error } = await sb.storage.from("videos").createSignedUrl(path, 60 * 60 * 6);
    if (error) throw error;
    return { type: "video", src: data.signedUrl };
  }
  return link ? parseSource(link) : null;
}
async function mountSource(stage, src, title) {
  if (src.type === "iframe") {
    stage.innerHTML = `<iframe src="${esc(src.src)}" title="${esc(title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" allowfullscreen></iframe>`;
  } else {
    stage.innerHTML = `<video controls autoplay playsinline></video>`;
    const v = $("video", stage);
    if (src.type === "hls" && !v.canPlayType("application/vnd.apple.mpegurl")) {
      await loadScript("https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js");
      const hls = new window.Hls();
      hls.loadSource(src.src); hls.attachMedia(v);
      stage._hls = hls;
    } else v.src = src.src;
  }
}
function closePlayer() {
  const wasOpen = !$("#player").classList.contains("hidden");
  play.n = (play.n || 0) + 1;
  cancelNext(); tracker.stop();
  if (wasOpen) setTimeout(refreshViews, 400);
  $("#player").classList.add("hidden");
  $("#player-ext").classList.add("hidden");
  $("#player-stage").innerHTML = "";
  const st = $("#player-stage"); if (st._hls) { st._hls.destroy(); st._hls = null; }
  document.body.style.overflow = "";
}
function loadScript(src) {
  return new Promise((res, rej) => {
    if ([...document.scripts].some((s) => s.src === src)) return res();
    const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
  });
}
$("#player-back").onclick = closePlayer;
$("#player-skip").onclick = () => tracker.skipIntro();

/* ---------------- admin ---------------- */
async function renderAdmin() {
  const list = state.content;
  const { count: users } = await sb.from("profiles").select("*", { count: "exact", head: true });
  const { data: st } = await sb.rpc("admin_stats");
  state.stats = new Map((st || []).map((r) => [r.content_id, r]));
  const views = list.reduce((s, c) => s + (c.views || 0), 0);
  $("#stats").innerHTML = [
    [t("Registered members"), users ?? "–", "red"], [t("Movies"), list.filter((c) => c.kind === "movie").length],
    [t("Series"), list.filter((c) => c.kind === "series").length],
    [t("Videos"), list.filter((c) => c.kind === "video").length], [t("Live streams"), list.filter((c) => c.kind === "live").length],
    [t("Total views"), views.toLocaleString(loc())], [t("Total likes"), list.reduce((n, c) => n + (c.likes || 0), 0).toLocaleString(loc())],
  ].map(([l, v, cls]) => `<div class="stat ${cls || ""}"><b>${v}</b><span>${l}</span></div>`).join("");

  $("#cat-list").innerHTML = [...new Set(list.map((c) => c.category).filter(Boolean))].map((c) => `<option value="${esc(c)}">`).join("");
  const f = $("#content-form"), keep = f.series_id.value;
  f.series_id.innerHTML = list.filter((c) => c.kind === "series").map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join("");
  if (keep && byId(keep)) f.series_id.value = keep;
  fillSpinoffs(f.id.value, f.spinoff_of.value);
  $("#admin-list").innerHTML = list.length ? list.map((c) => adminItem(c) + epsOf(c).map(adminItem).join("")).join("") : `<p class="hint">${t("No content uploaded yet.")}</p>`;
}
function statLine(c) {
  if (c.kind === "live" || soon(c)) return "";
  const s = state.stats.get(c.id), bits = [];
  if (s) bits.push(t("👤 {n} watched", { n: s.viewers }), t("✅ {p}% reached the end", { p: Math.round((s.finished / s.viewers) * 100) }), t("📊 {p}% watched on average", { p: Math.round(s.avg_pct) }));
  if (c.kind !== "episode") bits.push(`👍 ${c.likes || 0}`);
  return bits.length ? `<p class="stat-line">${bits.join(" · ")}</p>` : "";
}
function adminItem(c) {
  const ep = c.kind === "episode";
  const video = c.kind === "series" ? "· " + esc(lenText(c)) : c.video_path ? t("· 📁 File") : c.video_url && ytInfo(c.video_url) ? "· ▶ YouTube" : c.video_url ? t("· 🔗 Link") : t("· ⚠ No video");
  return `
    <div class="admin-item ${ep ? "is-ep" : ""}">
      <div class="thumb" style="${posterOf(c) ? `background-image:url('${cssUrl(posterOf(c))}')` : ""}">${posterOf(c) ? "" : "🎞"}</div>
      <div><h4>${ep ? esc(epCode(c)) + " · " : ""}${esc(c.title)} ${liveNow(c) ? '<span class="badge-live" style="position:static;display:inline-flex">LIVE</span>' : ""}</h4>
        <p>${esc(kindName(c.kind))} · ${esc(catName(c.category))} · ${t("{n} views", { n: c.views })} ${c.featured ? t("· ⭐ Banner") : ""} ${soon(c) ? `· ⏳ COMING SOON${c.release_date ? " (" + esc(fmtDate(c.release_date)) + ")" : ""}` : ""} ${video} ${hasTrailer(c) ? "· 🎞 " + clips(c).map((_, i) => esc(clipName(c, i))).join(", ") : ""} ${originOf(c) ? "· 🔀 " + esc(t("Spin-off of {title}", { title: originOf(c).title })) : ""}</p>${statLine(c)}</div>
      <div class="acts">
        ${c.kind === "live" ? `<button data-act="live" data-id="${c.id}" class="${c.is_live ? "on" : ""}">${c.is_live ? t("⏹ End stream") : t("🔴 Go live")}</button>` : ""}
        ${c.kind === "series" ? `<button data-act="addep" data-id="${c.id}" class="on">${t("＋ Episode")}</button>` : ""}
        <button data-act="soon" data-id="${c.id}" class="${soon(c) ? "on" : ""}">${soon(c) ? t("🚀 Release now") : "⏳ COMING SOON"}</button>
        ${ep ? "" : `<button data-act="addspin" data-id="${c.id}">${t("＋ Spin-off")}</button>`}
        ${ep ? "" : `<button data-act="feat" data-id="${c.id}">${c.featured ? t("Unfeature") : t("⭐ Feature")}</button>`}
        <button data-act="edit" data-id="${c.id}">${t("✏ Edit")}</button>
        <button data-act="del" data-id="${c.id}" class="del">${t("🗑 Delete")}</button>
      </div></div>`;
}

$("#admin-list").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const c = byId(b.dataset.id);
  if (!c) return;
  if (b.dataset.act === "edit") return fillForm(c);
  if (b.dataset.act === "addep") return newEpisode(c);
  if (b.dataset.act === "addspin") return newSpinoff(c);
  if (b.dataset.act === "del") {
    const gone = [c, ...epsOf(c)];
    if (!(await ask(gone.length > 1 ? t('Permanently delete "{title}" and all its episodes ({n})?', { title: c.title, n: gone.length - 1 }) : t('Permanently delete "{title}"?', { title: c.title })))) return;
    const { error } = await sb.from("content").delete().eq("id", c.id);
    if (error) return toast(t("Delete failed"), true);
    const files = gone.flatMap((x) => [x.video_path, ...clips(x).map((k) => k.path)]).filter(Boolean);
    if (files.length) sb.storage.from("videos").remove(files);
    const posters = gone.map((x) => posterPath(x.thumbnail_url)).filter(Boolean);
    if (posters.length) sb.storage.from("posters").remove(posters);
    toast(t("Deleted"));
  } else {
    const act = b.dataset.act;
    const patch = act === "live" ? { is_live: !c.is_live } : act === "soon" ? { coming_soon: !c.coming_soon } : { featured: !c.featured };
    if (act === "soon" && patch.coming_soon && releaseAt(c) && releaseAt(c).getTime() <= Date.now()) Object.assign(patch, { release_date: null, release_at: null });
    const { error } = await sb.from("content").update(patch).eq("id", c.id);
    if (error) return toast(t("Update failed"), true);
    toast(act === "live" ? (patch.is_live ? t("🔴 You're live!") : t("Stream ended")) : act === "soon" ? (patch.coming_soon ? t("⏳ Marked as COMING SOON") : t("🚀 Released!")) : t("Updated"));
  }
  await loadContent(); renderAdmin();
});

function posterPath(url) {
  const marker = "/storage/v1/object/public/posters/";
  return url && url.includes(marker) ? decodeURIComponent(url.split(marker)[1]) : null;
}

// show only the fields that fit the chosen type
function syncKind() {
  const f = $("#content-form"), k = f.kind.value, edit = !!f.id.value;
  const vis = (sel, on) => $$(sel, f).forEach((el) => el.classList.toggle("hidden", !on));
  vis(".ep-only", k === "episode"); vis(".not-ep", k !== "episode");
  vis(".series-only", k === "series"); vis(".not-series", k !== "series"); vis(".live-only", k === "live"); vis(".not-live-series", k !== "live" && k !== "series");
  // a series (or an episode) can't turn into another type, so its episodes and files never get lost
  const fixed = edit && (fillForm.kind === "series" || fillForm.kind === "episode");
  [...f.kind.options].forEach((o) => (o.disabled = fixed ? o.value !== fillForm.kind : edit && (o.value === "series" || o.value === "episode")));
}
function suggestEpisode() {
  const f = $("#content-form");
  if (f.id.value || f.kind.value !== "episode") return;
  const nums = state.eps.filter((e) => e.series_id === f.series_id.value && e.season === +f.season.value).map((e) => e.episode);
  f.episode.value = nums.length ? Math.max(...nums) + 1 : 1;
}
function newEpisode(series) {
  const f = $("#content-form"), eps = epsOf(series);
  resetForm();
  f.kind.value = "episode"; f.series_id.value = series.id;
  f.season.value = eps.length ? eps[eps.length - 1].season : 1;
  syncKind(); suggestEpisode();
  f.scrollIntoView({ behavior: "smooth" });
  f.title.focus({ preventScroll: true });
}
// a title can't be a spin-off of itself or of its own spin-offs
function fillSpinoffs(selfId, value) {
  const f = $("#content-form"), self = selfId && byId(selfId), below = self ? [self] : [];
  for (let i = 0; i < below.length; i++) spinoffsOf(below[i]).forEach((x) => { if (!below.includes(x)) below.push(x); });
  f.spinoff_of.innerHTML = `<option value="">${esc(t("Not a spin-off"))}</option>` + state.content.filter((x) => !below.includes(x)).map((x) => `<option value="${x.id}">${esc(x.title)} (${esc(kindName(x.kind))})</option>`).join("");
  f.spinoff_of.value = value || "";
  if (f.spinoff_of.selectedIndex < 0) f.spinoff_of.value = "";
}
function newSpinoff(c) {
  const f = $("#content-form");
  resetForm();
  f.spinoff_of.value = c.id; f.category.value = c.category || "";
  f.scrollIntoView({ behavior: "smooth" });
  f.title.focus({ preventScroll: true });
}
// "1:05" or "65" -> seconds; null when empty, NaN when it can't be read
function parseClock(s) {
  s = s.trim(); if (!s) return null;
  if (!/^\d+(:[0-5]?\d){0,2}$/.test(s)) return NaN;
  return s.split(":").reduce((n, x) => n * 60 + +x, 0);
}

// trailers & teasers in the form: one row each
let formClips = [];
function setClips(list) { formClips = list.map((k) => ({ ...k })); renderClips(); }
function renderClips() {
  ["trailer", "teaser"].forEach((kind) => {
    const mine = formClips.filter((k) => k.kind === kind);
    $(`#clips-${kind}`).innerHTML = mine.map((k, i) => `<div class="clip-row" data-i="${formClips.indexOf(k)}">
      <b>${esc(clipKind(kind))} ${i + 1}</b>
      <input type="url" value="${esc(k.url || "")}" placeholder="${esc(t("Paste a YouTube / Vimeo / mp4 link"))}" aria-label="${esc(clipKind(kind))} ${i + 1}" />
      <span class="file-pick clip-pick" tabindex="0"><input type="file" accept="video/*" /><span class="fp-btn">${esc(t("Choose file"))}</span><span class="fp-name">${esc(clipFile(k))}</span></span>
      <button type="button" class="clip-del" title="${esc(t("Remove"))}" aria-label="${esc(t("Remove"))}">✕</button></div>`).join("");
    const add = $(`#add-${kind}`);
    add.classList.toggle("hidden", mine.length >= CLIP_MAX[kind]);
    add.textContent = `${kind === "trailer" ? t("＋ Add trailer") : t("＋ Add teaser")} (${mine.length}/${CLIP_MAX[kind]})`;
  });
}
function clipFile(k) { return k.file ? k.file.name : k.path ? t("📁 Uploaded file") : t("No file chosen"); }
$("#clip-form").addEventListener("click", (e) => {
  const add = e.target.closest("[data-add-clip]"), del = e.target.closest(".clip-del"), pick = e.target.closest(".clip-pick");
  if (add) {
    formClips.push({ kind: add.dataset.addClip }); renderClips();
    $(`#clips-${add.dataset.addClip} .clip-row:last-child input`).focus();
  } else if (del) { formClips.splice(+del.closest(".clip-row").dataset.i, 1); renderClips(); }
  else if (pick && e.target.type !== "file") $("input", pick).click();
});
$("#clip-form").addEventListener("keydown", (e) => { const p = e.target.closest(".clip-pick"); if (p && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); $("input", p).click(); } });
// a clip is a link or a file: choosing one clears the other
$("#clip-form").addEventListener("input", (e) => {
  const row = e.target.closest(".clip-row"); if (!row || e.target.type === "file") return;
  const k = formClips[+row.dataset.i];
  k.url = e.target.value.trim(); k.file = k.path = undefined;
  $(".fp-name", row).textContent = clipFile(k);
});
$("#clip-form").addEventListener("change", (e) => {
  const row = e.target.closest(".clip-row"); if (!row || e.target.type !== "file" || !e.target.files[0]) return;
  const k = formClips[+row.dataset.i];
  k.file = e.target.files[0]; k.url = k.path = undefined;
  $("input[type=url]", row).value = ""; $(".fp-name", row).textContent = clipFile(k);
});

$("#content-form").kind.addEventListener("change", () => { syncKind(); suggestEpisode(); });
$("#content-form").series_id.addEventListener("change", suggestEpisode);
$("#content-form").season.addEventListener("input", suggestEpisode);

function fillForm(c) {
  const f = $("#content-form");
  f.reset();
  ["id", "title", "description", "kind", "category", "year", "duration", "age_rating", "thumbnail_url", "video_url", "release_date", "cast_names"].forEach((k) => (f[k].value = c[k] ?? ""));
  fillSpinoffs(c.id, c.spinoff_of);
  f.intro_start.value = c.intro_end ? fmtClock(c.intro_start) : ""; f.intro_end.value = c.intro_end ? fmtClock(c.intro_end) : "";
  f.release_time.value = c.release_at && timeIL(new Date(c.release_at)) !== "00:00" ? timeIL(new Date(c.release_at)) : "";
  setClips(clips(c));
  f.featured.checked = c.featured; f.is_live.checked = c.is_live; f.coming_soon.checked = c.coming_soon;
  $("#release-wrap").classList.toggle("hidden", !c.coming_soon);
  $("#form-title").textContent = t("Edit: {title}", { title: c.title });
  fillForm.title = c.title; fillForm.kind = c.kind;
  if (c.kind === "episode") { f.series_id.value = c.series_id; f.season.value = c.season; f.episode.value = c.episode; }
  syncKind();
  $("#cancel-edit").classList.remove("hidden");
  $("button[type=submit]", f).textContent = t("Save changes");
  syncFileNames();
  f.scrollIntoView({ behavior: "smooth" });
}
function resetForm() {
  const f = $("#content-form");
  f.reset(); f.id.value = ""; $("#release-wrap").classList.add("hidden"); $("#yt-preview").classList.add("hidden");
  setClips([]); fillSpinoffs();
  $("#form-title").textContent = t("Upload new content");
  $("#cancel-edit").classList.add("hidden");
  syncKind();
  $("button[type=submit]", f).textContent = t("Publish");
  syncFileNames();
  $(".form-error", f).textContent = "";
}
$("#cancel-edit").onclick = resetForm;
// YouTube auto-import: paste a link -> title, poster, kind filled in
function bestYtThumb(id) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img.naturalWidth > 120 ? ytThumb(id, "maxresdefault") : ytThumb(id));
    img.onerror = () => res(ytThumb(id));
    img.src = ytThumb(id, "maxresdefault");
  });
}
let ytReq = 0;
async function onVideoUrl() {
  const f = $("#content-form"), box = $("#yt-preview");
  const yt = ytInfo(f.video_url.value);
  if (!yt) { box.classList.add("hidden"); return; }
  const my = ++ytReq;
  box.classList.remove("hidden");
  box.innerHTML = `<img src="${ytThumb(yt.id)}" alt=""><div><span class="yt-tag">YouTube</span><b>${t("Loading details from YouTube...")}</b></div>`;
  let meta = null;
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + yt.id)}`);
    if (r.ok) meta = await r.json();
  } catch {}
  const thumb = await bestYtThumb(yt.id);
  if (my !== ytReq) return;
  if (!f.title.value.trim() && meta?.title) f.title.value = meta.title.slice(0, 120);
  if (!f.thumbnail_url.value.trim() && !f.thumb_file.files.length) f.thumbnail_url.value = thumb;
  if (yt.live && !f.id.value && f.kind.value !== "episode") { f.kind.value = "live"; f.is_live.checked = true; syncKind(); }
  box.innerHTML = `<img src="${esc(thumb)}" alt=""><div><span class="yt-tag">YouTube</span>
    <b>${esc(meta?.title || t("YouTube video"))}</b>
    <small>${meta ? t("Channel: {name} · ", { name: esc(meta.author_name) }) : ""}${meta ? t("Title and poster filled in automatically") : t("Couldn't read the details – the video may be private or block embedding")}</small></div>`;
}
$("#content-form").video_url.addEventListener("input", () => { clearTimeout(onVideoUrl._t); onVideoUrl._t = setTimeout(onVideoUrl, 350); });
$("#content-form").coming_soon.addEventListener("change", (e) => $("#release-wrap").classList.toggle("hidden", !e.target.checked));

function uploadWithProgress(bucket, path, file, onProgress) {
  return new Promise(async (resolve, reject) => {
    const { data: { session } } = await sb.auth.getSession();
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("apikey", SUPABASE_KEY);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(xhr.responseText || "upload failed")));
    xhr.onerror = () => reject(new Error("network error"));
    xhr.send(file);
  });
}
const safeName = (n) => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${(n.split(".").pop() || "bin").replace(/[^a-z0-9]/gi, "").toLowerCase()}`;

$("#content-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, err = $(".form-error", f), btn = $("button[type=submit]", f);
  const prog = $("#upload-progress"), bar = $("div", prog), lbl = $("span", prog);
  err.textContent = "";
  const title = f.title.value.trim();
  if (!title) return (err.textContent = t("Title is required"));
  const videoFile = f.video_file.files[0], thumbFile = f.thumb_file.files[0];
  const isEpisode = f.kind.value === "episode";
  const wanted = isEpisode ? [] : ["trailer", "teaser"].flatMap((kind) => formClips.filter((k) => k.kind === kind && (k.file || k.url || k.path)));
  if (wanted.some((k) => k.file && k.file.size > 50 * 1024 * 1024)) return (err.textContent = t("The trailer file is over 50MB. Upload a smaller file or use a link."));
  if (wanted.some((k) => k.url && !(/^https?:\/\//i.test(k.url) && parseSource(k.url)))) return (err.textContent = t("That trailer link isn't valid"));
  const noIntro = f.kind.value === "series" || f.kind.value === "live";
  const is = noIntro ? null : parseClock(f.intro_start.value), ie = noIntro ? null : parseClock(f.intro_end.value);
  if (Number.isNaN(is) || Number.isNaN(ie) || (ie === null && is !== null) || (ie !== null && (ie <= (is || 0) || ie > 36000))) return (err.textContent = t("The intro times must look like 0:10 and 0:45, and the end must come after the start"));
  if (videoFile && videoFile.size > 50 * 1024 * 1024) return (err.textContent = t("The video file is over 50MB. Upload a smaller file or use a link."));
  if (f.video_url.value && !parseSource(f.video_url.value)) return (err.textContent = t("That video link isn't valid"));
  if (f.thumbnail_url.value.trim() && !/^https?:\/\/\S+$/i.test(f.thumbnail_url.value.trim())) return (err.textContent = t("That image link isn't valid"));
  const rd = f.release_date.value.trim(), rt = f.release_time.value.trim();
  if (f.coming_soon.checked && rt && !/^([01]\d|2[0-3]):[0-5]\d$/.test(rt)) return (err.textContent = t("Release time must look like 20:00"));
  if (f.coming_soon.checked && rd && !(/^\d{4}-\d{2}-\d{2}$/.test(rd) && !isNaN(new Date(rd + "T00:00:00")))) return (err.textContent = t("Release date must look like 2027-03-01"));

  const editing = f.id.value ? byId(f.id.value) : null;
  const isEp = f.kind.value === "episode", isSeries = f.kind.value === "series";
  const parent = isEp ? byId(f.series_id.value) : null, sn = +f.season.value, en = +f.episode.value;
  if (isEp) {
    if (!parent) return (err.textContent = t("Create a series first, then add episodes to it"));
    if (!Number.isInteger(sn) || sn < 1 || sn > 99 || !Number.isInteger(en) || en < 1 || en > 999) return (err.textContent = t("Season and episode must be whole numbers, starting from 1"));
    if (state.eps.some((x) => x.series_id === parent.id && x.season === sn && x.episode === en && x.id !== f.id.value)) return (err.textContent = t("That episode number already exists in this season"));
  }
  const row = {
    title, description: f.description.value.trim(), kind: f.kind.value, category: f.category.value.trim() || "General",
    year: f.year.value ? +f.year.value : null, duration: f.duration.value.trim() || null, age_rating: f.age_rating.value.trim(),
    thumbnail_url: f.thumbnail_url.value.trim() || null, video_url: f.video_url.value.trim() || null,
    featured: f.featured.checked, is_live: f.kind.value === "live" && f.is_live.checked && !f.coming_soon.checked,
    coming_soon: f.coming_soon.checked, release_date: f.coming_soon.checked && rd ? rd : null,
    release_at: f.coming_soon.checked && rd ? israelTime(rd, rt || "00:00").toISOString() : null,
    video_path: editing?.video_path ?? null,
    cast_names: f.cast_names.value.split(",").map((s) => s.trim()).filter(Boolean).join(", "),
    spinoff_of: f.spinoff_of.value || null, intro_start: ie === null ? null : is || 0, intro_end: ie,
  };
  Object.assign(row, isEp
    ? { series_id: parent.id, season: sn, episode: en, category: parent.category, featured: false, spinoff_of: null }
    : { series_id: null, season: null, episode: null });
  if (isSeries) row.video_url = row.video_path = null;
  if (row.video_url && !videoFile) row.video_path = null;

  btn.disabled = true;
  try {
    if (thumbFile) {
      const p = `${state.user.id}/${safeName(thumbFile.name)}`;
      const { error } = await sb.storage.from("posters").upload(p, thumbFile, { upsert: true, contentType: thumbFile.type });
      if (error) throw error;
      row.thumbnail_url = sb.storage.from("posters").getPublicUrl(p).data.publicUrl;
    }
    if (videoFile && !isSeries) {
      const p = `${state.user.id}/${safeName(videoFile.name)}`;
      prog.classList.remove("hidden");
      await uploadWithProgress("videos", p, videoFile, (r) => { bar.style.width = `${Math.round(r * 100)}%`; lbl.textContent = t("Uploading video... {p}%", { p: Math.round(r * 100) }); });
      row.video_path = p; row.video_url = null;
    }
    row.trailers = [];
    for (const k of wanted) {
      if (k.file) {
        const p = `${state.user.id}/${safeName(k.file.name)}`;
        prog.classList.remove("hidden");
        await uploadWithProgress("videos", p, k.file, (r) => { bar.style.width = `${Math.round(r * 100)}%`; lbl.textContent = t("Uploading trailer... {p}%", { p: Math.round(r * 100) }); });
        k.path = p; k.file = undefined; // saving again after an error won't upload it twice
      }
      row.trailers.push(k.path ? { kind: k.kind, path: k.path } : { kind: k.kind, url: k.url });
    }
    const { error } = editing
      ? await sb.from("content").update(row).eq("id", editing.id)
      : await sb.from("content").insert({ ...row, created_by: state.user.id });
    if (error) throw error;
    if (editing) { // files that are no longer used
      const keep = [row.video_path, ...row.trailers.map((k) => k.path)];
      const old = [editing.video_path, ...clips(editing).map((k) => k.path)].filter((p) => p && !keep.includes(p));
      if (old.length) sb.storage.from("videos").remove(old);
    }
    toast(editing ? t("Changes saved ✓") : t("Published on MANFLIX ✓"));
    resetForm();
    await loadContent(); renderAdmin();
  } catch (ex) {
    console.error(ex);
    err.textContent = t("Save failed: ") + (ex.message || ex);
  } finally {
    btn.disabled = false;
    prog.classList.add("hidden"); bar.style.width = "0";
  }
});

$("#admin-btn").onclick = () => { if (state.profile?.is_admin) { show("admin"); renderAdmin(); } };
$("#admin-back").onclick = () => { show("browse"); renderBrowse(); };

/* ---------------- legal ---------------- */
const LEGAL_EN = {
  terms: `<h2>Terms of Use – MANFLIX</h2><p class="upd">Last updated: December 2026</p>
    <h3>1. General</h3><p>MANFLIX is a streaming service by Man Studio. By signing up and using the site you agree to these terms.</p>
    <h3>2. Your membership</h3><ul><li>To watch content you need an account with a username, email and password. Titles marked as free can be watched without one.</li><li>Your membership is personal – don't transfer or share it.</li><li>You are responsible for keeping your password secret.</li></ul>
    <h3>3. Rules of conduct</h3><ul><li>Don't download, copy, record or redistribute content from the site.</li><li>Don't choose an offensive username or impersonate others (including Man Studio).</li><li>Don't try to hack, bypass restrictions or disrupt the site.</li></ul>
    <h3>4. Copyright</h3><p>All content on the site belongs to Man Studio or is shown with permission, and is protected by copyright.</p>
    <h3>5. Ending the service</h3><p>Man Studio may block or delete accounts that break the rules, and may change or stop the service at any time.</p>
    <h3>6. Liability</h3><p>The service is provided "as is", with no guarantee of continuous availability.</p>`,
  privacy: `<h2>Privacy Policy – MANFLIX</h2><p class="upd">Last updated: December 2026</p>
    <h3>What we store</h3><ul><li>The username and email address you entered when signing up.</li><li>Your password – stored encrypted only; we can't see it.</li><li>The viewer profiles you create: their name and icon.</li><li>For each profile: My List, likes, and how far you got in each video.</li><li>An overall view count per title.</li></ul>
    <h3>Why</h3><p>To manage your membership, let you sign in, show you the content and your list, and let you continue where you stopped. Man Studio also sees totals per title, such as how many people liked it or watched to the end, without names.</p>
    <h3>Sharing</h3><p>We don't sell or share your information with third parties. Data is stored with our infrastructure provider, Supabase.</p>
    <h3>Deleting your data</h3><p>You can ask Man Studio to delete your account and all related data at any time.</p>
    <h3>Cookies</h3><p>The site stores your sign-in data in your browser so you don't have to sign in every time, along with your language, chosen profile and intro sound setting.</p><p>Videos and trailers from YouTube, Vimeo or Twitch load from those sites, which have their own privacy policies.</p>`,
};

const LEGAL_HE = {
  terms: `<h2>תנאי שימוש – MANFLIX</h2><p class="upd">עודכן לאחרונה: דצמבר 2026</p>
    <h3>1. כללי</h3><p>MANFLIX הוא שירות צפייה של Man Studio. ההרשמה והשימוש באתר מהווים הסכמה לתנאים אלה.</p>
    <h3>2. המנוי</h3><ul><li>כדי לצפות בתוכן יש ליצור מנוי עם שם משתמש, אימייל וסיסמה. תכנים שמסומנים כפתוחים אפשר לראות גם בלי מנוי.</li><li>המנוי אישי – אין להעביר או לשתף אותו.</li><li>את/ה אחראי/ת לשמירה על סודיות הסיסמה.</li></ul>
    <h3>3. כללי התנהגות</h3><ul><li>אסור להוריד, להעתיק, להקליט או להפיץ מחדש תוכן מהאתר.</li><li>אסור לבחור שם משתמש פוגעני או להתחזות לאחרים (כולל ל-Man Studio).</li><li>אסור לנסות לפרוץ, לעקוף הגבלות או לפגוע בפעילות האתר.</li></ul>
    <h3>4. זכויות יוצרים</h3><p>כל התכנים באתר שייכים ל-Man Studio או מוצגים ברשות, ומוגנים בזכויות יוצרים.</p>
    <h3>5. הפסקת שירות</h3><p>Man Studio רשאית לחסום או למחוק מנוי שמפר את הכללים, ולשנות או להפסיק את השירות בכל עת.</p>
    <h3>6. אחריות</h3><p>השירות ניתן כפי שהוא (AS IS), ללא התחייבות לזמינות רציפה.</p>`,
  privacy: `<h2>מדיניות פרטיות – MANFLIX</h2><p class="upd">עודכן לאחרונה: דצמבר 2026</p>
    <h3>איזה מידע אנחנו שומרים</h3><ul><li>שם משתמש וכתובת אימייל שהזנת בהרשמה.</li><li>סיסמה – נשמרת מוצפנת בלבד ואיננו יכולים לראות אותה.</li><li>פרופילי הצפייה שיצרת: השם והדמות שלהם.</li><li>לכל פרופיל: "הרשימה שלי", לייקים, ועד איפה הגעת בכל סרטון.</li><li>מונה צפיות כללי לכל כותר.</li></ul>
    <h3>למה</h3><p>כדי לנהל את המנוי, לאפשר כניסה, להציג לך את התוכן והרשימה שלך, ולאפשר לך להמשיך מאיפה שעצרת. Man Studio רואה גם סיכומים לכל כותר, למשל כמה אנשים אהבו אותו או צפו עד הסוף, בלי שמות.</p>
    <h3>שיתוף מידע</h3><p>איננו מוכרים או משתפים את המידע שלך עם צד שלישי. המידע מאוחסן אצל ספק התשתית Supabase.</p>
    <h3>מחיקת מידע</h3><p>ניתן לבקש מ-Man Studio למחוק את המנוי וכל המידע הקשור אליו בכל עת.</p>
    <h3>עוגיות</h3><p>האתר שומר בדפדפן את נתוני ההתחברות שלך כדי שלא תצטרך/י להתחבר כל פעם, וגם את השפה, הפרופיל שבחרת והגדרת צליל הפתיחה.</p><p>סרטונים וטריילרים מ-YouTube, מ-Vimeo או מ-Twitch נטענים מהאתרים האלה, שיש להם מדיניות פרטיות משלהם.</p>`,
};
function openLegal(which) {
  openLegal.which = which;
  $("#legal-content").innerHTML = (window.I18N && window.I18N.lang === "he" ? LEGAL_HE : LEGAL_EN)[which];
  $("#legal").classList.remove("hidden");
}

/* ---------------- file pickers & confirm dialog ---------------- */
function syncFileNames() {
  $$(".file-pick:not(.clip-pick)").forEach((w) => {
    const inp = $("input", w), name = $(".fp-name", w);
    const file = inp.files && inp.files[0];
    name.textContent = file ? file.name : t("No file chosen");
    name.classList.toggle("has", !!file);
  });
}
$$(".file-pick input").forEach((inp) => inp.addEventListener("change", syncFileNames));
$$(".file-pick").forEach((w) => w.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("input", w).click(); } }));
$$(".file-pick").forEach((w) => w.setAttribute("tabindex", "0"));

function ask(title) {
  return new Promise((resolve) => {
    const m = $("#ask");
    $("#ask-title").textContent = title;
    m.classList.remove("hidden");
    $("#ask-ok").focus();
    const done = (v) => { m.classList.add("hidden"); $("#ask-ok").onclick = $("#ask-cancel").onclick = null; m.onclick = null; resolve(v); };
    $("#ask-ok").onclick = () => done(true);
    $("#ask-cancel").onclick = () => done(false);
    m.onclick = (e) => { if (e.target === m) done(false); };
  });
}

/* ---------------- language switch ---------------- */
document.addEventListener("manflix:lang", () => {
  syncFileNames();
  renderClips();
  const f = $("#content-form");
  fillSpinoffs(f.id.value, f.spinoff_of.value);
  if (f.id.value) { $("#form-title").textContent = t("Edit: {title}", { title: fillForm.title || "" }); $("button[type=submit]", f).textContent = t("Save changes"); }
  else { $("#form-title").textContent = t("Upload new content"); $("button[type=submit]", f).textContent = t("Publish"); }
  $$(".form-error").forEach((e) => (e.textContent = ""));
  $$(".eye").forEach((b) => (b.title = b.ariaLabel = b.classList.contains("on") ? t("Hide password") : t("Show password")));
  if (state.user && !$("#browse").classList.contains("hidden")) renderBrowse();
  if (state.user && !$("#admin").classList.contains("hidden")) renderAdmin();
  if ((state.user || state.guest) && titleOpen()) route();
  if (state.user && !$("#who").classList.contains("hidden")) showWho(showWho.manage);
  if (renderFree.rows) renderFree();
  if (state.vp) renderProfileMenu();
  if (!$("#legal").classList.contains("hidden") && openLegal.which) openLegal(openLegal.which);
  if (f.video_url.value && !$("#yt-preview").classList.contains("hidden")) onVideoUrl();
});
syncFileNames();
syncKind();
setClips([]); fillSpinoffs();

/* ---------------- global events ---------------- */
document.addEventListener("click", (e) => {
  const eye = e.target.closest(".eye");
  if (eye) {
    const inp = eye.parentElement.querySelector("input");
    const showIt = inp.type === "password";
    inp.type = showIt ? "text" : "password";
    inp.classList.add("pw");
    eye.classList.toggle("on", showIt);
    eye.title = eye.ariaLabel = showIt ? t("Hide password") : t("Show password");
    inp.focus();
    return;
  }
  const go = e.target.closest("[data-go]");
  if (go) {
    e.preventDefault();
    // from a shared page: the address stays, so signing in lands back on the same title
    if (state.guest) { exitGuest(); show("landing"); renderFree(); }
    authView(go.dataset.go);
    return;
  }
  const lk = e.target.closest("[data-like]");
  if (lk) { toggleLike(lk.dataset.like); return; }
  const np = e.target.closest("[data-next-play]");
  if (np) { play(np.dataset.nextPlay); return; }
  if (e.target.closest("[data-next-cancel]")) { cancelNext(); return; }
  const se = e.target.closest("[data-season]");
  if (se) { state.season[se.dataset.series] = +se.dataset.season; $("#tp-eps").outerHTML = episodesHTML(byId(se.dataset.series)); return; }
  const open = e.target.closest("[data-open]");
  if (open) { e.preventDefault(); openLegal(open.dataset.open); return; }
  const tr = e.target.closest("[data-trailer]");
  if (tr) { play(tr.dataset.trailer, { i: +(tr.dataset.clip || 0) }); return; }
  if (e.target.closest("[data-surprise]")) { surprise(); return; }
  const who = e.target.closest("[data-person]");
  if (who) { // everything with this person
    history.pushState("", "", location.pathname + location.search); goTitle.scroll = 0; closeTitlePage();
    $(".search").classList.add("open"); $("#search-input").value = state.query = who.dataset.person; renderBrowse(); return;
  }
  const rs = e.target.closest("[data-restart]");
  if (rs) { play(rs.dataset.restart, false, true); return; }
  const pl = e.target.closest("[data-play]");
  if (pl) { play(pl.dataset.play); return; }
  const ml = e.target.closest("[data-mylist]");
  if (ml) { toggleMyList(ml.dataset.mylist, ml); return; }
  const info = e.target.closest("[data-info]");
  if (info) { closePreview(); goTitle(info.dataset.info); return; }
  if (e.target.closest("[data-tp-back]")) { leaveTitlePage(); return; }
  const inl = e.target.closest("[data-inline]");
  if (inl) { playInline(inl.dataset.inline, +(inl.dataset.clip || 0)); return; }
  const sh = e.target.closest("[data-share]");
  if (sh) { shareTitle(sh.dataset.share); return; }
  if (e.target.closest("[data-close]") || e.target.classList.contains("modal")) { e.target.closest(".modal").classList.add("hidden"); return; }
  const tab = e.target.closest("[data-tab]");
  if (tab && state.guest) { history.pushState("", "", location.pathname + location.search); route(); return; }
  if (tab) {
    if (titleOpen()) { history.pushState("", "", location.pathname + location.search); goTitle.scroll = 0; closeTitlePage(); }
    state.tab = tab.dataset.tab; renderBrowse(); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (e.target.closest("#avatar")) $("#profile").classList.toggle("open");
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("#player").classList.contains("hidden")) return closePlayer();
  if (!$("#ask").classList.contains("hidden")) return $("#ask-cancel").click();
  if (!$("#intro").classList.contains("hidden")) return $("#intro").click();
  closePreview();
  $$(".modal").forEach((m) => m.classList.add("hidden"));
});
window.addEventListener("scroll", () => $("#nav").classList.toggle("solid", scrollY > 60));
$("#search-toggle").onclick = () => { $(".search").classList.toggle("open"); $("#search-input").focus(); };
$("#search-input").addEventListener("input", (e) => {
  if (titleOpen()) { history.pushState("", "", location.pathname + location.search); goTitle.scroll = 0; closeTitlePage(); }
  state.query = e.target.value.trim(); renderBrowse();
});

/* ---------------- boot ---------------- */
async function onSession(session) {
  if (!session) {
    state.user = state.profile = state.vp = null; state.vps = [];
    if (state.channel) { sb.removeChannel(state.channel); state.channel = null; }
    stopHero(); closePlayer();
    if (titleOpen()) closeTitlePage();
    setContent([]);
    if (routeId() && (await enterGuest())) return;
    show("landing"); authView("hero"); renderFree();
    return;
  }
  exitGuest();
  state.user = session.user;
  await loadProfile();
  await Promise.all([loadContent(), loadViewerProfiles()]);
  subscribeRealtime();
  const saved = sessionStorage.getItem(vpKey());
  if (saved && state.vps.some((x) => x.id === saved)) await chooseProfile(saved, false);
  else { state.vp = null; showWho(false); }
  if (state.profile?.is_admin) toast(t("👑 Welcome, {name} – admin mode on", { name: state.profile.username }));
}

let lastUid;
sb.auth.onAuthStateChange((event, session) => {
  const uid = session?.user?.id || null;
  if (event === "TOKEN_REFRESHED" || (uid === lastUid && event !== "INITIAL_SESSION")) return;
  lastUid = uid;
  setTimeout(async () => {
    try { await onSession(session); } catch (ex) { console.error(ex); toast(t("Loading error"), true); }
    $("#loader").classList.add("done");
  }, 0);
});
})();

// installable app (PWA)
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW", e)));
}

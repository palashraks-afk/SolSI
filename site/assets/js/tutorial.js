import { connectStory } from "./story-scroll.js";
// "How to use it": one short step-by-step tutorial per equipment type, text and a diagram for every step.
// Wording is read from the card at render time (help-cards.js), so it stays bound to the reviewed version.
// Emergency mode shows steps only for clinically approved cards; everything else stays in practice.
import { shell, still } from "./shell.js";
import { FIRST_AID, DEVICES, canShowCard, isApproved } from "./help-cards.js";
import { ART, ART_FOR } from "./tutorial-art.js";

/** Tutorial key → what to ask first, and which card holds the reviewed wording. */
export const TUTORIALS = {
  aed: { name: "AED (defibrillator)", card: "aed", ask: "age", find: "aed" },
  naloxone: { name: "Naloxone nasal spray", card: "naloxone", find: "naloxone" },
  bleed: { name: "Bleeding-control kit", card: "bleed", find: "bleed" },
  lifering: { name: "Life ring", card: "drowning", find: "lifering" },
  epinephrine: { name: "Epinephrine auto-injector", ask: "label", find: "epinephrine" },
};

const params = new URLSearchParams(location.search);
const practice = params.get("practice") === "1";
const from = ["find", "help", "devices"].find(source => source === params.get("from"));
shell("tutorial.html");
document.body.classList.toggle("help-practice", practice);

const $ = id => document.getElementById(id);
const view = $("tutorial-view");
const host = location.hostname.toLowerCase();
// Same rule as Help: a real tel: link only on a public HTTPS site, never in practice.
const canDial = !practice && location.protocol === "https:" && !/^(?:localhost|\[::1\])$|\.localhost$|\.local$|^127\.|\.preview\.chatgpt\.site$/i.test(host);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function callBar() {
  $("tutorial-call").innerHTML = canDial
    ? `<a class="call" href="tel:911">Call 911</a><p class="small">Outside the U.S., call your local emergency number.</p>`
    : `<button type="button" class="call sim" id="sim-call">${practice ? "Simulate 911 call" : "Call 911 (demo: cannot dial)"}</button><p class="small" id="sim-note" role="status"></p>`;
  $("sim-call")?.addEventListener("click", () => { $("sim-note").textContent = practice ? "Practice only. No call was placed." : "This demo cannot dial. On a phone, dial 911 directly."; });
}

function back() {
  const a = $("tutorial-back");
  if (from === "find") {
    a.textContent = "← Back to the map"; a.href = "find.html";
    // Going back keeps the map where it was; a fresh visit to find.html is the fallback.
    a.addEventListener("click", e => {
      if (!document.referrer || history.length <= 1) return;
      const previous = new URL(document.referrer);
      if (previous.origin === location.origin && previous.pathname.endsWith("/find.html")) {
        e.preventDefault();
        history.back();
      }
    });
  }
  else if (from === "help") { a.textContent = "← Back to your steps"; a.href = "index.html#journey"; }
  else if (from === "devices") { a.textContent = "← Devices"; a.href = "devices.html#" + (location.hash.slice(1) || "devices"); }
  // In practice the How to use switch above the page already links both ways.
  else if (practice) a.hidden = true;
  else { a.textContent = "← Help"; a.href = "index.html"; }
}

function heading(text) {
  const h = document.createElement("h2");
  h.tabIndex = -1; h.textContent = text;
  return h;
}

function message(title, body, links = []) {
  view.replaceChildren();
  const box = document.createElement("article");
  box.className = "tut-message";
  const h = heading(title);
  box.append(h);
  for (const line of [].concat(body)) box.append(Object.assign(document.createElement("p"), { textContent: line }));
  if (links.length) {
    const row = document.createElement("div"); row.className = "row";
    for (const [href, text, cls = "btn ghost"] of links) row.append(Object.assign(document.createElement("a"), { href, textContent: text, className: cls }));
    box.append(row);
  }
  view.append(box);
  h.focus();
}

const practiceHref = key => `tutorial.html?practice=1${from ? "&from=" + from : ""}#${key}`;
const hasApprovedVersion = (card, key) => card && isApproved(card) && params.get("approved") === `${key}@${card.version}`;

function awaitReview(key) {
  message("Steps awaiting clinical review", [
    "Emergency instructions require a clinically reviewed version that matches the device.",
    "Follow the dispatcher and read the instructions printed on the device."],
  [[practiceHref(key), "Open the practice version"]]);
}

/** A question asked before any steps, when the steps depend on the person's age or the exact device. */
function ask(key, t) {
  view.replaceChildren();
  const box = document.createElement("section");
  box.className = "tut-ask";
  const options = document.createElement("div");
  options.className = "help-choices";
  const choice = (text, sub, act) => {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "btn ghost" });
    b.textContent = text;
    if (sub) b.append(Object.assign(document.createElement("span"), { className: "model-label", textContent: sub }));
    b.addEventListener("click", act);
    options.append(b);
  };
  if (t.ask === "age") {
    box.append(heading("Who is it for?"), Object.assign(document.createElement("p"), { textContent: "The steps here are for adults and teenagers." }));
    choice("Adult or teenager", "", () => steps(key, t, FIRST_AID[t.card]));
    choice("Child or baby", "", () => message("Follow the dispatcher", [
      "Steps for children and babies are not in this app yet.",
      "Tell the dispatcher the child's age. They will guide you, including whether and how to use the AED."]));
  } else {
    box.append(heading("Which exact device is it?"), Object.assign(document.createElement("p"), { textContent: "Match the name and the cap wording on the label. Steps differ between devices." }));
    for (const [id, card] of Object.entries(DEVICES)) choice(card.title, card.model, () => steps(key, t, card, id));
    choice("A different device, or not sure", "", () => message("Use the label on the device", [
      "This app only has steps for the devices listed.",
      "Read the instructions printed on the device. In an emergency, tell the dispatcher what the label says."]));
  }
  box.append(options);
  view.append(box);
  box.querySelector("h2").focus();
}

/** One step per screen with large Back and Next buttons, or every step in a list. */
function steps(key, t, card, artKey = t.card) {
  if (!card) return message("Not available", "This tutorial could not be found.");
  if (!canShowCard(card, practice) || (!practice && !hasApprovedVersion(card, artKey))) return awaitReview(key);
  const art = ART[ART_FOR[artKey] ?? ART_FOR[key] ?? key] ?? [];
  const total = card.steps.length;
  let i = 0, list = false, story = false;
  let stopStory = () => {};
  view.replaceChildren();
  const box = document.createElement("article");
  box.className = "tutorial";
  const review = isApproved(card) ? `Clinically reviewed on ${esc(card.review.date)} · version ${esc(card.version ?? "")}` : "Practice only · clinical review pending";
  box.innerHTML = `<h2 tabindex="-1">${esc(card.title)}</h2>
    ${card.model ? `<p class="tut-model">${esc(card.model)}</p>` : ""}
    <p class="card-review">${review}</p>
    <div class="tut-stage"></div>
    <div class="tut-controls">
      <button type="button" class="btn ghost tut-prev">Back</button>
      <span class="tut-count" aria-hidden="true"></span>
      <button type="button" class="btn tut-next">Next step</button>
    </div>
    <div class="row tut-extra"><button type="button" class="btn ghost tut-all" aria-pressed="false">Show all steps</button>
      ${practice ? '<button type="button" class="btn ghost tut-story" aria-pressed="false">Scroll walkthrough</button>' : ""}
      <button type="button" class="btn ghost tut-restart">Start again</button></div>
    <p class="small">Source ${card.sources.map(([n, u]) => `<a href="${esc(u)}">${esc(n)}</a>`).join(" · ")}</p>`;
  view.append(box);
  const stage = box.querySelector(".tut-stage"), prev = box.querySelector(".tut-prev"), next = box.querySelector(".tut-next");
  const figure = n => `<figure class="tut-step"><div class="tut-art">${art[n] ?? `<p class="tut-noart">No picture for this step. The text is complete.</p>`}</div>
    <figcaption><span class="tut-n">Step ${n + 1} of ${total}</span><span class="tut-text">${esc(card.steps[n])}</span></figcaption></figure>`;
  const all = box.querySelector(".tut-all"), storyButton = box.querySelector(".tut-story");
  const render = focus => {
    stopStory();
    stopStory = () => {};
    box.classList.toggle("list", list);
    all.setAttribute("aria-pressed", String(list));
    all.textContent = list ? "One step at a time" : "Show all steps";
    storyButton?.setAttribute("aria-pressed", String(story));
    if (story) {
      stage.innerHTML = `<div class="scroll-story tut-scroll-story">
        <figure class="story-stage"><div class="tut-art"></div><figcaption></figcaption></figure>
        <ol class="story-chapters">${card.steps.map((text, index) =>
          `<li data-story-step><button type="button">Step ${index + 1}</button><p>${esc(text)}</p></li>`).join("")}</ol>
      </div>`;
      const scene = stage.querySelector(".scroll-story");
      stopStory = connectStory(scene, index => {
        scene.querySelector(".tut-art").innerHTML = art[index] ?? '<p class="tut-noart">Read the selected step.</p>';
        scene.querySelector("figcaption").textContent = `Step ${index + 1} of ${total}`;
      });
      disconnectTutorialStory = stopStory;
    } else if (list) stage.innerHTML = `<ol class="tut-list">${card.steps.map((_, n) => `<li>${figure(n)}</li>`).join("")}</ol>`;
    else {
      stage.innerHTML = figure(i);
      if (!still) stage.firstElementChild.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
    }
    prev.disabled = list || story || i === 0;
    next.disabled = list || story;
    next.textContent = i === total - 1 ? "Done" : "Next step";
    box.querySelector(".tut-count").textContent = list || story ? "" : `${i + 1} / ${total}`;
    if (focus) stage.querySelector(".tut-text")?.setAttribute("tabindex", "-1"), stage.querySelector(".tut-text")?.focus();
  };
  prev.addEventListener("click", () => { if (i > 0) { i--; render(true); } });
  next.addEventListener("click", () => {
    if (i < total - 1) { i++; render(true); return; }
    next.blur();
    box.querySelector(".tut-restart").focus();
  });
  box.querySelector(".tut-restart").addEventListener("click", () => {
    i = 0;
    list = story = false;
    render(true);
  });
  all.addEventListener("click", () => {
    list = !list;
    story = false;
    render(false);
  });
  storyButton?.addEventListener("click", () => {
    story = !story;
    list = false;
    render(false);
    if (story) stage.querySelector("[data-story-step] button")?.focus();
  });
  box.addEventListener("keydown", e => {
    if (list || story || e.target.closest("input,textarea")) return;
    if (e.key === "ArrowRight") next.click();
    if (e.key === "ArrowLeft") prev.click();
  });
  render(false);
  box.querySelector("h2").focus();
}

let disconnectTutorialStory = () => {};
function open() {
  disconnectTutorialStory();
  disconnectTutorialStory = () => {};
  const key = location.hash.slice(1);
  const t = Object.hasOwn(TUTORIALS, key) ? TUTORIALS[key] : null;
  $("tutorial-title").textContent = t ? `How to use it: ${t.name}` : "How to use it";
  document.title = `${t ? t.name + " · " : ""}How to use it | Lifegrid`;
  $("tutorial-mode").textContent = practice ? "Practice demo. Not for emergencies." : "Call first. Follow the dispatcher.";
  const findLink = $("tutorial-find");
  findLink.hidden = !t || from === "find";
  if (t) findLink.href = `find.html?item=${t.find}&near=1&from=tutorial${practice ? "&practice=1" : ""}`;
  if (!t) {
    view.replaceChildren();
    const pick = document.createElement("div"); pick.className = "situation-grid";
    for (const [k, v] of Object.entries(TUTORIALS)) pick.append(Object.assign(document.createElement("a"), { className: "situation-link", href: (practice ? "?practice=1" : "") + "#" + k, textContent: v.name }));
    view.append(heading("Choose the equipment"), pick);
    return;
  }
  if (!practice) {
    const available = t.card ? hasApprovedVersion(FIRST_AID[t.card], t.card)
      : Object.entries(DEVICES).some(([id, card]) => hasApprovedVersion(card, id));
    if (!available) return awaitReview(key);
  }
  if (t.ask) ask(key, t); else steps(key, t, FIRST_AID[t.card]);
}

callBar();
back();
open();
addEventListener("hashchange", open);

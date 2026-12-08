import { isApproved, canShowCard } from "./help-cards.js";
import { ITEMS } from "./icons.js";
import { attachEquipmentViewer } from "./equipment-viewer.js";

// Map links attach to the numbered step that mentions the equipment. Card wording stays fixed.
const EQUIPMENT_LOOKUP = {
  aed: { step: 0, item: "aed", label: "Find nearest AED" },
  naloxone: { step: 1, item: "naloxone", label: "Find nearest naloxone" },
  bleed: { step: 2, item: "bleed", label: "Find nearest bleeding-control kit" },
  drowning: { step: 1, item: "lifering", label: "Find nearest life ring" },
};

export function createCardView(target, headingTag = "h3") {
  let timer = null, audio = null, reading = null;
  let removeModel = () => {};

  function stopAudio() {
    clearInterval(timer);
    timer = null;
    if (reading) {
      reading = null;
      window.speechSynthesis?.cancel();
    }
    const read = target.querySelector(".read-card");
    const beat = target.querySelector(".beat-card");
    if (read) read.textContent = "Read aloud";
    if (beat) beat.textContent = "Start practice beat";
  }

  function clear() {
    stopAudio();
    removeModel();
    target.replaceChildren();
  }

  function message(title, description) {
    clear();
    const article = document.createElement("article");
    article.className = "steps";
    const heading = document.createElement(headingTag);
    heading.tabIndex = -1;
    heading.textContent = title;
    const text = document.createElement("p");
    text.textContent = description;
    article.append(heading, text);
    target.append(article);
    heading.focus();
  }

  function readCard(card, button, status, practice) {
    if (reading) {
      stopAudio();
      return;
    }
    const speech = window.speechSynthesis;
    const voice = speech?.getVoices().find(candidate => candidate.localService && /^en\b/i.test(candidate.lang));
    if (!voice || !window.SpeechSynthesisUtterance) {
      status.textContent = "An on-device voice is unavailable. You can read the steps above.";
      return;
    }
    stopAudio();
    status.textContent = "";
    const prefix = practice ? "Practice only. " : "Follow the dispatcher’s instructions first. ";
    const utterance = new SpeechSynthesisUtterance(prefix + card.title + ". " + card.steps.join(" "));
    utterance.voice = voice;
    reading = utterance;
    button.textContent = "Stop reading";
    utterance.onend = utterance.onerror = () => {
      if (reading !== utterance) return;
      reading = null;
      button.textContent = "Read aloud";
    };
    speech.speak(utterance);
  }

  function toggleBeat(button) {
    if (timer) {
      stopAudio();
      return;
    }
    stopAudio();
    audio ??= new AudioContext();
    button.textContent = "Stop practice beat";
    timer = setInterval(() => {
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(.25, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .08);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + .09);
    }, 60000 / 110);
  }

  function show(key, card, practice) {
    if (!canShowCard(card, practice)) {
      message(card.title, "This card is awaiting clinical review. You can view it in First-aid Cards for practice. In an emergency, follow the dispatcher.");
      const link = Object.assign(document.createElement("a"), {
        href: card.model ? "first-aid.html#epinephrine" : "first-aid.html#" + key,
        textContent: "Open practice cards",
      });
      target.querySelector("article").append(link);
      return;
    }
    clear();
    const lookup = Object.hasOwn(EQUIPMENT_LOOKUP, key) ? EQUIPMENT_LOOKUP[key] : null;
    const review = isApproved(card) ? `Clinically reviewed on ${card.review.date}` : "Practice only · Clinical review pending";
    target.innerHTML = `<article class="steps" style="--c:${ITEMS[key]?.color ?? "#0F766E"}">
      <${headingTag} tabindex="-1">${card.title}</${headingTag}>
      ${card.model ? `<p>${card.model}</p>` : ""}
      <p class="card-review">${review}</p>
      <ol>${card.steps.map((step, i) => `<li><div>${step}
        ${lookup?.step === i ? `<div class="step-map"><a class="btn ghost" href="find.html?item=${lookup.item}&amp;near=1">${lookup.label}</a>
          <p>Choose a starting point or use your location on the map page.</p></div>` : ""}
      </div></li>`).join("")}</ol>
      <div class="row"><button type="button" class="btn read-card">Read aloud</button>
        ${practice && card.beat && window.AudioContext ? `<button type="button" class="btn ghost beat-card">Start practice beat</button>` : ""}
      </div>
      <p class="read-status" role="status"></p>
      <div class="card-equipment"></div>
      <p class="small">Source ${card.sources.map(([name, url]) => `<a href="${url}">${name}</a>`).join(" · ")}</p>
    </article>`;
    const read = target.querySelector(".read-card");
    read.addEventListener("click", () => readCard(card, read, target.querySelector(".read-status"), practice));
    const beat = target.querySelector(".beat-card");
    beat?.addEventListener("click", () => toggleBeat(beat));
    if (practice) removeModel = attachEquipmentViewer(target.querySelector(".card-equipment"), key, Boolean(card.illustration));
    target.querySelector(headingTag).focus();
  }

  return { clear, message, show, stopAudio };
}

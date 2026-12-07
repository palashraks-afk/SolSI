// Small effects, each used where it explains something. All are skipped when reduced motion is asked for.
const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Kinetic headline: split into letters that rise. Screen readers get the plain sentence. */
export function kinetic(el){
  if (still || el.classList.contains("kin")) return;
  el.setAttribute("aria-label", el.textContent.trim());
  let i = 0;
  const split = node => {
    if (node.nodeType === 3){
      const out = document.createDocumentFragment();
      for (const part of node.textContent.split(/(\s+)/)){
        if (!part.trim()){ out.append(part); continue; }
        const word = document.createElement("span"); word.className = "w"; word.setAttribute("aria-hidden", "true");
        for (const ch of part){ const l = document.createElement("span"); l.className = "l"; l.style.setProperty("--i", i++); l.textContent = ch; word.append(l); }
        out.append(word);
      }
      node.replaceWith(out);
    } else [...node.childNodes].forEach(split);
  };
  [...el.childNodes].forEach(split);
  el.classList.add("kin");
}

/** Count-up: runs to the number already written in the element, once it is on screen. */
export function countUp(el){
  const text = el.textContent, found = text.match(/[\d,]+(\.\d+)?/);
  if (still || !found) return;
  const target = parseFloat(found[0].replace(/,/g, "")), decimals = (found[1] || ".").length - 1;
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    const start = performance.now();
    const step = now => {
      const k = Math.min(1, (now - start)/1100), v = target*(1 - Math.pow(1-k, 3));
      el.textContent = text.replace(found[0], v.toLocaleString("en-US", {minimumFractionDigits:decimals, maximumFractionDigits:decimals}));
      if (k < 1) requestAnimationFrame(step); else el.textContent = text;
    };
    requestAnimationFrame(step);
  }, {threshold:.4}).observe(el);
}

/** Foil card: tilts toward the pointer and a band of light follows. */
export function tilt(card){
  if (still) return;
  card.addEventListener("pointermove", e => {
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left)/r.width, y = (e.clientY - r.top)/r.height;
    card.style.setProperty("--ry", `${(x - .5)*16}deg`); card.style.setProperty("--rx", `${(.5 - y)*14}deg`);
    card.style.setProperty("--sx", `${(x - .5)*70}%`); card.style.setProperty("--shine", 1);
  });
  card.addEventListener("pointerleave", () => { for (const k of ["--rx","--ry","--shine","--sx"]) card.style.removeProperty(k); });
}

/** Line draw: an SVG path appears as if being sketched. */
export function draw(path, delay = 0){
  if (still || !path?.getTotalLength) return;
  const len = path.getTotalLength(), dash = path.getAttribute("stroke-dasharray");
  if (dash) return path.animate([{opacity:0}, {opacity:1}], {duration:500, delay, fill:"backwards"});
  path.animate([{strokeDasharray:`${len} ${len}`, strokeDashoffset:len}, {strokeDasharray:`${len} ${len}`, strokeDashoffset:0}], {duration:900, delay, easing:"ease-in-out", fill:"backwards"});
}

/** Mask transition: the new layer opens inside a growing circle. */
export function wipe(el){
  if (still || !el) return;
  el.animate([{clipPath:"circle(0% at 50% 50%)"}, {clipPath:"circle(80% at 50% 50%)"}], {duration:650, easing:"cubic-bezier(.3,.7,.2,1)"});
}

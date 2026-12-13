// Scroll chooses a chapter when it reaches the reading line. Buttons work independently.
export function connectStory(host, show) {
  const chapters = [...(host?.querySelectorAll("[data-story-step]") ?? [])];
  if (!chapters.length) return () => {};
  let active = -1, frame = null;
  const set = index => {
    if (index === active) return;
    active = index;
    chapters.forEach((chapter, i) => chapter.querySelector("button")
      .setAttribute("aria-current", i === active ? "step" : "false"));
    show(index);
  };
  const read = () => {
    frame = null;
    const bounds = host.getBoundingClientRect();
    const readingLine = innerHeight * .58;
    if (bounds.top > readingLine || bounds.bottom < readingLine) return;
    let next = 0;
    for (const [index, chapter] of chapters.entries()) {
      if (chapter.getBoundingClientRect().top > readingLine) break;
      next = index;
    }
    set(next);
  };
  const onScroll = () => { if (frame === null) frame = requestAnimationFrame(read); };
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  for (const [index, chapter] of chapters.entries()) {
    chapter.querySelector("button").addEventListener("click", () => set(index), { signal: controller.signal });
  }
  if (!motion.matches) addEventListener("scroll", onScroll, { passive: true, signal: controller.signal });
  set(0);
  return () => {
    controller.abort();
    if (frame !== null) cancelAnimationFrame(frame);
  };
}

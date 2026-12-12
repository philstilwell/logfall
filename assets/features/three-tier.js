// The poster and both expandable readings are usable without scripting.
(() => {
  const bar = document.querySelector(".case-bar");
  const menu = bar.querySelector(".case-explore");
  const links = [...bar.querySelectorAll(".feature-jump-links a")];
  const levels = [...document.querySelectorAll(".case-level")];
  const poster = document.querySelector(".case-poster");
  const viewer = poster.querySelector("dialog");
  const dismiss = () => {
    menu.open = false;
    menu.querySelector("summary").focus({ preventScroll: true });
  };
  document.addEventListener("keydown", event => {
    if (menu.open && event.key === "Escape") dismiss();
  });
  document.addEventListener("click", event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener("focusout", event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
  });

  if (viewer && typeof viewer.showModal === "function") {
    for (const link of poster.querySelectorAll("[data-poster-open]")) {
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        const image = viewer.querySelector("img");
        image.src = poster.querySelector("a img").src;
        viewer.showModal();
        viewer.scrollTo(0, 0);
      });
    }
    viewer.addEventListener("click", event => {
      if (event.target === viewer) viewer.close();
    });
  }

  function current(index) {
    const active = links[index];
    if (!active || active.hasAttribute("aria-current")) return;
    links.forEach(link => link.removeAttribute("aria-current"));
    active.setAttribute("aria-current", "location");
    const nav = active.parentElement;
    if (nav.scrollWidth > nav.clientWidth && !nav.querySelector(":focus-visible")) {
      nav.scrollLeft += active.getBoundingClientRect().left - nav.getBoundingClientRect().left
        + (active.offsetWidth - nav.clientWidth) / 2;
    }
  }
  function track() {
    const line = Math.min(window.innerHeight * .42, bar.offsetHeight + 175);
    let index = 0;
    levels.forEach((level, i) => {
      if (level.open && level.getBoundingClientRect().top <= line) index = i + 1;
    });
    current(index);
  }
  function reveal(target) {
    if (!target) return;
    if (poster.contains(target)) {
      window.scrollTo({ top: 0 });
      current(0);
      return;
    }
    const level = target.closest(".case-level");
    if (!level) return;
    level.open = true;
    const heading = level.querySelector("summary");
    const destination = heading.contains(target) ? level : target;
    destination.scrollIntoView({ block: "start" });
    if (destination === level) heading.focus({ preventScroll: true });
    current(levels.indexOf(level) + 1);
  }
  function followHash() {
    if (location.hash) reveal(document.getElementById(location.hash.slice(1)));
  }
  links.forEach(link => link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    followHash();
  }));
  window.addEventListener("hashchange", followHash);
  levels.forEach((level, i) => level.addEventListener("toggle", () => {
    if (level.open) current(i + 1);
    else track();
  }));
  window.addEventListener("scroll", track, { passive: true });
  const measure = () => {
    document.body.style.setProperty("--bar", bar.offsetHeight + "px");
    track();
  };
  if (typeof ResizeObserver === "function") new ResizeObserver(measure).observe(bar);
  else window.addEventListener("resize", measure);
  measure();
  followHash();
})();

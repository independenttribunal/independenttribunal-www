(() => {
  const links = Array.from(document.querySelectorAll(".forensic-switch a"));
  const panels = links.map(link => document.getElementById(link.hash.slice(1)));
  if (panels.length !== 2 || panels.some(panel => !panel)) return;

  function select(index) {
    links.forEach((link, i) => {
      if (i === index) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
      panels[i].hidden = i !== index;
    });
  }

  function fromHash(scroll = false) {
    const target = document.getElementById(location.hash.slice(1));
    const index = panels.findIndex(panel => target && panel.contains(target));
    select(index < 0 ? 0 : index);
    if (scroll && index >= 0) target.scrollIntoView();
  }

  links.forEach((link, i) => link.addEventListener("click", event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    select(i);
  }));
  window.addEventListener("hashchange", () => fromHash(true));
  fromHash(true);
})();

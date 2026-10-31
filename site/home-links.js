// Old deep links keep working: the component sections moved to /components/, so a home address with one of
// their ids in the hash (/#tags) is forwarded to /components/#tags. The ids come from the page (data-s-moved
// on <html>, written by the build), so the list never drifts. Without scripting the entry links on the home
// page still reach /components/.
(() => {
  const moved = new Set((document.documentElement.dataset.sMoved || "").split(" ").filter(Boolean));
  const forward = () => {
    let id = "";
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    if (moved.has(id)) location.replace(new URL(`components/#${id}`, location.href));
  };
  forward();
  addEventListener("hashchange", forward);
})();

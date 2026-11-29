// Mounts every optional kit script on the fixture page, with no renderer for the map list.
window.__disposers = [
  UniformInteractions.mount(document),
  UniformContextMenu.mount(document),
  UniformMapList.mount(document.querySelector("[data-u-map-list]")),
];
document.documentElement.dataset.uBooted = "true";

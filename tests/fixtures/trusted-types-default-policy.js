// The default Trusted Types policy a MapLibre page installs, as documented in docs/map-integration.md.
// MapLibre creates its worker from a URL string; this admits only a same-origin worker script.
if (window.trustedTypes?.createPolicy) {
  window.trustedTypes.createPolicy("default", {
    createScriptURL(value) {
      if (new URL(value, location.href).origin === location.origin) return value;
      throw new TypeError("Blocked a cross-origin script URL: " + value);
    },
  });
}

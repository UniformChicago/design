import "../../interactions/charts.js";

// Static chart markup, as a build step would write it, for specs that load a page with scripts off.
export default (spec) => globalThis.UniformCharts.render(spec);

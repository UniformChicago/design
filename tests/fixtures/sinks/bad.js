// Every line below is a sink the lint must report (line numbers are asserted by the unit test).
el.innerHTML = x;
el.outerHTML = x;
el.insertAdjacentHTML("beforeend", x);
document.write(x);
document.writeln(x);
frame.srcdoc = x;
eval(x);
new Function("return 1");
setTimeout("run()", 10);
setInterval(`run()`, 10);
el.setAttribute("onclick", "run()");
el["innerHTML"] = x;
range.createContextualFragment(x);
new DOMParser().parseFromString(x, "text/html");
document.createElement("script");
const t = `${el.innerHTML}`;

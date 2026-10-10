// innerHTML, outerHTML, eval(x) and document.write(x) in a line comment are ignored.
/* insertAdjacentHTML and
   new Function("x") in a block comment are ignored */
const message = "Do not use innerHTML or eval(x) here";
const pattern = /["'`]innerHTML/;
const a = 4 / 2;
const b = a / 2; // division is not a regex
el.textContent = `${message} ${a}`;
el.setAttribute("aria-label", "onclick is fine as a value");
el.setAttribute("data-u-state", "open");
setTimeout(() => el.remove(), 10);
setTimeout(run, 10);
const evaluate = (value) => value;
evaluate(1);

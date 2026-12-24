const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const script = fs.readFileSync(path.join(__dirname, "../assets/search.js"), "utf8");

function element(tag) {
  return {
    tag, style: {}, children: [], listeners: {}, value: "", textContent: "",
    replaceChildren() { this.children = []; },
    append(...children) { this.children.push(...children); },
    contains(target) { return this === target || this.children.includes(target); },
    setAttribute() {},
    addEventListener(name, callback) { this.listeners[name] = callback; },
    set innerHTML(value) { this.html = value; this.children = []; }
  };
}

function page(language = "en") {
  const input = element("input"), results = element("div");
  const document = {
    documentElement: element("html"), events: {},
    getElementById: (id) => ({ searchInput: input, searchResults: results }[id]),
    createElement: element,
    addEventListener(name, callback) { this.events[name] = callback; }
  };
  let deliver;
  vm.runInNewContext(script, {
    window: { __ROOT_PREFIX__: "../", __LANGUAGE__: language },
    document, localStorage: { getItem: () => null },
    fetch: () => new Promise((resolve) => { deliver = resolve; })
  });
  return {
    input, results,
    type(q) { input.value = q; input.listeners.input(); },
    dismiss() { document.events.click({ target: element("outside") }); },
    async load(index, ok = true) {
      deliver({ ok, json: async () => index });
      await new Promise((resolve) => setImmediate(resolve));
    }
  };
}

const row = { language: "en", title: "Data pipeline", description: "ETL", url: "data.html", text: "pipeline" };

test("loading the index replays an already typed query", async () => {
  const p = page();
  p.type("pipeline");
  assert.equal(p.results.style.display, "none");
  await p.load([row]);
  assert.equal(p.results.style.display, "block");
  assert.equal(p.results.children[0].href, "../data.html");
});

test("latest input wins, and only the selected language appears", async () => {
  const p = page("vi");
  p.type("unrelated");
  p.type("pipeline");
  await p.load([row, { ...row, language: "vi", url: "vi/data.html" }]);
  assert.equal(p.results.children.length, 1);
  assert.equal(p.results.children[0].href, "../vi/data.html");
});

test("dismissal during loading does not reopen suggestions", async () => {
  const p = page();
  p.type("pipeline");
  p.dismiss();
  await p.load([row]);
  assert.equal(p.results.style.display, "none");
  p.type("pipeline");
  assert.equal(p.results.style.display, "block");
});

test("clearing a query while loading leaves suggestions hidden", async () => {
  const p = page();
  p.type("pipeline");
  p.type("");
  await p.load([row]);
  assert.equal(p.results.style.display, "none");
  assert.equal(p.results.children.length, 0);
});

test("metadata is rendered as literal text, not HTML", async () => {
  const p = page();
  await p.load([{ ...row, title: "<img src=x onerror=alert(1)>", description: "a < b" }]);
  p.type("pipeline");
  const link = p.results.children[0];
  assert.equal(link.children[0].textContent, "<img src=x onerror=alert(1)>");
  assert.equal(link.children[1].textContent, "a < b");
});

test("failed response leaves results closed", async () => {
  const p = page();
  p.type("pipeline");
  await p.load([row], false);
  assert.equal(p.results.style.display, "none");
});

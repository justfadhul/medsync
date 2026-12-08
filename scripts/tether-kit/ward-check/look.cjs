/* eslint-disable */
// node look.cjs <dir> <width> <scheme> <steps...>  ; step = "nav:Label" | "click:Text" | "shot:name" | "wait:ms" | "key:Control+k" | "type:text"
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const dir = process.argv[2];
fs.writeFileSync(
  path.join(dir, "index.html"),
  '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"></head><body>' +
    fs.readFileSync(path.join(dir, "tether-ward.html"), "utf8") +
    "</body></html>",
);
const srv = http
  .createServer((q, r) => {
    let f = path.join(dir, decodeURIComponent(q.url.split("?")[0]));
    if (q.url === "/") f = path.join(dir, "index.html");
    fs.readFile(f, (e, d) => {
      if (e) {
        r.writeHead(404);
        r.end();
        return;
      }
      r.writeHead(200, {
        "content-type": f.endsWith(".css")
          ? "text/css"
          : f.endsWith(".js")
            ? "text/javascript"
            : "text/html",
      });
      r.end(d);
    });
  })
  .listen(0, async () => {
    const b = await chromium.launch();
    const url = "http://localhost:" + srv.address().port + "/";
    const w = +process.argv[3] || 1440,
      scheme = process.argv[4] || "light";
    const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme });
    const errs = [];
    p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    p.on("pageerror", (e) => errs.push(String(e)));
    await p.goto(url);
    await p.waitForTimeout(700);
    for (const st of process.argv.slice(5)) {
      const i = st.indexOf(":");
      const k = st.slice(0, i),
        v = st.slice(i + 1);
      try {
        if (k === "nav") {
          if (w < 700) {
            await p.getByRole("button", { name: /menu/i }).first().click();
            await p.waitForTimeout(200);
          }
          await p
            .getByRole("navigation")
            .getByRole("button", { name: new RegExp("^" + v) })
            .first()
            .click();
        } else if (k === "click")
          await p.getByRole("button", { name: v, exact: true }).first().click();
        else if (k === "has")
          await p
            .getByRole("button", { name: new RegExp(v) })
            .first()
            .click();
        else if (k === "text") await p.getByText(v, { exact: false }).first().click();
        else if (k === "radio") await p.getByRole("radio", { name: v }).first().click();
        else if (k === "tab")
          await p
            .getByRole("tab", { name: new RegExp(v) })
            .first()
            .click();
        else if (k === "key") await p.keyboard.press(v);
        else if (k === "type") await p.keyboard.type(v);
        else if (k === "wait") await p.waitForTimeout(+v);
        else if (k === "shot") {
          await p.waitForTimeout(350);
          await p.screenshot({ path: path.join(dir, `s-${w}-${scheme}-${v}.png`), fullPage: true });
          const o = await p.evaluate(() => [
            document.documentElement.scrollWidth,
            document.documentElement.clientWidth,
          ]);
          if (o[0] > o[1]) console.log("SIDEWAYS", v, o);
        }
        await p.waitForTimeout(200);
      } catch (e) {
        console.log("FAIL", st, String(e).split("\n")[0]);
      }
    }
    if (errs.length) console.log("ERRS", errs.slice(0, 6));
    console.log("done");
    await b.close();
    srv.close();
  });

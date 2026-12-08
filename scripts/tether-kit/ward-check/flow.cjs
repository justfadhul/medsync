/* eslint-disable */
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const dir = process.argv[2];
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
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    const errs = [];
    p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    p.on("pageerror", (e) => errs.push(String(e)));
    p.setDefaultTimeout(4000);
    await p.goto("http://localhost:" + srv.address().port + "/");
    await p.waitForTimeout(600);
    const step = async (name, fn) => {
      try {
        await fn();
        await p.waitForTimeout(250);
        console.log("ok  ", name);
      } catch (e) {
        console.log("FAIL", name, String(e).split("\n")[0].slice(0, 160));
        await p.screenshot({ path: path.join(dir, "fail-" + name.replace(/\W+/g, "-") + ".png") });
        await p.keyboard.press("Escape");
      }
    };
    const btn = (n, ex) => p.getByRole("button", { name: n, exact: !!ex }).first();
    const nav = (n) =>
      p
        .getByRole("navigation")
        .getByRole("button", { name: new RegExp("^" + n) })
        .first()
        .click();
    const see = async (t) => {
      await p.getByText(t).first().waitFor();
    };
    await step("home coming", async () => {
      await btn("Coming", true).click();
      await see(/sees that you are coming/);
    });
    await step("home job done", async () => {
      await btn("Done", true).click();
      await see(/Done: Review the fluid chart/);
    });
    await step("seen dialog", async () => {
      await btn("See", true).click();
      await btn("Mark seen").click();
      await see(/marked seen/);
    });
    await step("row expand + order", async () => {
      await btn(/Show orders for Joseph/).click();
      await p.getByRole("button", { name: "Order", exact: true }).first().click();
      await p.getByLabel("Full blood count").check();
      await btn(/Place/).click();
      await see("Order placed");
      await btn(/Back to the patient/).click();
    });
    await step("cards hover", async () => {
      await p.getByRole("radio", { name: "Cards" }).click();
      await p.getByText("Mary Atim").first().hover();
      await see("Seen on the ward round");
      await p.getByRole("radio", { name: "Rows" }).click();
    });
    await step("round keep/stop/seen", async () => {
      await nav("Ward round");
      await p.getByRole("radio", { name: "Keep" }).first().click();
      await p.getByRole("radio", { name: "Stop" }).nth(1).click();
      await btn("Stop the order").click();
      await see(/Stopped:/);
      await btn("+ Take bloods").click();
      await btn("Seen · next patient").click();
      await see(/seen · next/);
    });
    await step("round change medicine opens prescribe", async () => {
      const li = p.locator("li", { hasText: /as prescribed/ }).first();
      await li.getByRole("radio", { name: "Change" }).click();
      await see(/^Change · /);
      await p.keyboard.press("Escape");
    });
    await step("prescribe", async () => {
      await nav("Prescribing");
      await btn("Prescribe").click();
      await btn("Macrolides").click();
      await p.screenshot({ path: path.join(dir, "f-rx1.png") });
    });
    await step("prescribe pick", async () => {
      const d = p.getByRole("dialog");
      await d.getByRole("button", { name: /mycin/ }).first().click();
      await d.getByLabel("Dose", { exact: true }).fill("500");
      await p.screenshot({ path: path.join(dir, "f-rx2.png") });
    });
    await p.keyboard.press("Escape");
    await p.waitForTimeout(200);
    await p.keyboard.press("Escape");
    await step("rx stop", async () => {
      await btn("Stop", true).click();
      await p.getByRole("dialog").getByRole("button", { name: /Stop/ }).last().click();
      await see(/stopped/i);
    });
    await step("jobs tick", async () => {
      await nav("Jobs");
      await p
        .getByRole("radio", { name: /Whole team/ })
        .click()
        .catch(() => btn(/Whole team/).click());
      await p.getByRole("checkbox").first().click();
      await see(/Done:/);
    });
    await step("consult answer", async () => {
      await nav("Consults");
      await btn("Answer", true).click();
      await p.screenshot({ path: path.join(dir, "f-consult.png") });
      await p.getByRole("dialog").getByRole("button").last().click();
    });
    await p.keyboard.press("Escape");
    await step("discharge", async () => {
      await nav("Discharge");
      await btn(/Start discharge/).click();
      await p.screenshot({ path: path.join(dir, "f-dis.png") });
      await p.keyboard.press("Escape");
    });
    await step("handover", async () => {
      await nav("Handover");
      await btn(/Send to Dr/).click();
      await p.screenshot({ path: path.join(dir, "f-hand.png") });
      await p.getByRole("dialog").getByRole("button").last().click();
      await see(/Sent 11:50/);
    });
    await step("schedule slot", async () => {
      await nav("Schedule");
      await p
        .getByRole("button", { name: /Ward round/ })
        .nth(1)
        .click();
      await p.screenshot({ path: path.join(dir, "f-sched.png") });
      await p
        .getByRole("radio", { name: "Places" })
        .click()
        .catch(() => btn("Places").click());
    });
    await step("rota swap dialog", async () => {
      await nav("Rota");
      await btn(/Ask for a swap/).click();
      await p.screenshot({ path: path.join(dir, "f-swap.png") });
      await p.keyboard.press("Escape");
      await btn("Accept", true).click();
      await see(/Accepted/);
    });
    await step("calendar event", async () => {
      await nav("Calendar");
      await p
        .getByRole("button", { name: /Mortality and morbidity/ })
        .first()
        .click();
      await btn(/Ask to go/).click();
      await p.screenshot({ path: path.join(dir, "f-cal.png") });
      await p.keyboard.press("Escape");
    });
    await step("chart access", async () => {
      await p.keyboard.press("Control+k");
      await p.keyboard.type("Grace");
      await p.keyboard.press("Enter");
      await p.getByRole("tab", { name: /Access/ }).click();
      await p.getByRole("switch").first().click();
      await p.getByRole("combobox").or(p.getByRole("textbox")).last().fill("Dr Ochieng");
      await p.keyboard.press("Enter");
      await p.screenshot({ path: path.join(dir, "f-access.png") });
    });
    await step("chart review sign", async () => {
      await btn(/Start today/).click();
      for (let i = 0; i < 5; i++)
        await p.getByRole("dialog").getByRole("button", { name: /^Next/ }).click();
      await p.screenshot({ path: path.join(dir, "f-review6.png") });
      await btn(/Sign the review/).click();
      await see(/Review signed/);
    });
    await p.keyboard.press("Escape");
    await step("switch user to senior, countersign", async () => {
      await btn(/^Demo/).click();
      await p.getByLabel("Signed in as").selectOption("sho");
      await p.keyboard.press("Escape");
      await see(/Signed in as/);
      await btn("Sign", true).click();
      await see(/countersigned/);
    });
    await step("simulate call", async () => {
      await btn(/^Demo/).click();
      await btn("A call from a nurse").click();
      await see(/is calling/);
    });
    console.log("ERRS", errs.slice(0, 5));
    await b.close();
    srv.close();
  });

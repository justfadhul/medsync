/**
 * The ward doctor desk, rebuilt on Tether Kit parts. One store (`ward-store.ts`), one shell, a page per file.
 * People, results and orders are the invented ward from the first prototype (`ward-data.ts`), unchanged.
 * Simulators live under "Demo", away from the clinical controls. Nothing is saved.
 */
import type { DoctorId, PatientId, UserKey } from "./ward-data";
import type { Ask, ChartTab, Desk, Page, WardState } from "./ward-store";
import { useEffect, useMemo, useState } from "react";

import {
  AppShell,
  Avatar,
  Banner,
  Breadcrumb,
  Button,
  CommandPalette,
  cx,
  Label,
  Notice,
  NUM,
  PageHeader,
  PLACE,
  Popover,
  Segments,
  Select,
  SideNav,
  Tag,
  ToastRegion,
  useToasts,
} from "@/components/tether-kit";
import { clerkFor, SAMPLE_SUBJECT } from "./clerk-data";
import { ChartPage, OrderDialog, ReviewDialog } from "./ward-chart";
import { clearClerkDrafts, clerkingWaiting, ClerkPage, freeBed, NEW_ADMISSION } from "./ward-clerk";
import { CLERK_ID, clerkSubject, CLINIC, ClinicPage, FromClinic, useClinic } from "./ward-clinic";
import { DOCTORS, GRADE_LABEL, NOW, SIM_CALL_REASONS, USERS, WARD } from "./ward-data";
import { HomePage, RoundPage } from "./ward-home";
import {
  AdviceDialog,
  CallsPage,
  CallUpDialog,
  ConsultsPage,
  JobsPage,
  ResultsPage,
  SeenDialog,
} from "./ward-inbox";
import { DischargeDialog, DischargePage, HandoverPage } from "./ward-leave";
import { PAGE_HUE, pageIcon } from "./ward-place";
import { PrescribeDialog, RxPage } from "./ward-rx";
import {
  callFrom,
  DeskContext,
  draftNote,
  firstName,
  nurseFirst,
  onCall,
  openCalls,
  PAGE_TITLE,
  patientOf,
  rotaNeedsMe,
  scoreOf,
  seed,
  shortDr,
  unseenLabs,
  userDoctor,
} from "./ward-store";
import { CalendarPage, RotaPage, SchedulePage } from "./ward-team";

type Theme = "auto" | "light" | "dark";
type Where = "ward" | "clinic";
const CLINIC_PAGES = ["line", "tests", "notes", "screen"] as const;
type ClinicId = (typeof CLINIC_PAGES)[number];
const isClinic = (p: Page): p is ClinicId => (CLINIC_PAGES as readonly string[]).includes(p);
const TEAM_PAGES: Page[] = ["schedule", "rota", "calendar"];

export function WardSite() {
  const [s, setS] = useState<WardState>(() => seed());
  const [page, setPage] = useState<Page>("home");
  /** One doctor, one desk: the same person on the ward or in their clinic room. */
  const [where, setWhere] = useState<Where>("ward");
  /** The clinic patient the clerking desk is open for; none until the doctor clerks someone. */
  const [clerkPid, setClerkPid] = useState<string | null>(null);
  const [back, setBack] = useState<Page>("home");
  const [chart, setChart] = useState<{ pid: PatientId; tab: ChartTab } | null>(null);
  const [dlg, setDlg] = useState<Ask | null>(null);
  const [palette, setPalette] = useState(false);
  /** The clerking desk mounts on first visit and then stays, hidden, so its draft survives a look at a chart. */
  const [clerkOpened, setClerkOpened] = useState(false);
  const [theme, setTheme] = useState<Theme>("auto");
  const [rail, setRail] = useState(() => {
    try {
      return localStorage.getItem("tk-ward-rail") === "1";
    } catch {
      return false;
    }
  });
  const toasts = useToasts();

  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const me = userDoctor(s);
  const clinic = useClinic(toasts.push, me.name);
  const desk = useMemo<Desk>(() => {
    const mut: Desk["mut"] = (fn) =>
      setS((old) => {
        const d = structuredClone(old);
        fn(d);
        return d;
      });
    const say = toasts.push;
    const go = (p: Page) => {
      if (p === "clerk") setClerkOpened(true);
      if (isClinic(p)) setWhere("clinic");
      else if (!TEAM_PAGES.includes(p) && p !== "clerk") setWhere("ward");
      setPage(p);
      window.scrollTo({ top: 0 });
    };
    const openChart: Desk["openChart"] = (pid, tab = "overview") => {
      setChart({ pid, tab });
      setPage((p) => {
        if (p !== "chart") setBack(p);
        return "chart";
      });
      window.scrollTo({ top: 0 });
    };
    return {
      s,
      mut,
      me,
      senior: me.grade === "cons" || me.grade === "sho",
      hod: me.grade === "hod",
      intern: me.grade === "intern",
      now: NOW.time,
      say,
      page,
      go,
      chart,
      openChart,
      ask: setDlg,
      answerCall: (id, eta) => {
        const c = s.calls.find((x) => x.id === id);
        if (!c) return;
        mut((d) => {
          const x = d.calls.find((y) => y.id === id)!;
          x.state = "going";
          x.eta = eta;
        });
        say(
          eta === "coming now"
            ? `${callFrom(c)} sees that you are coming`
            : `${callFrom(c)} sees: ${eta}`,
        );
      },
      finishCall: (id) => {
        const c = s.calls.find((x) => x.id === id);
        if (!c) return;
        mut((d) => {
          const x = d.calls.find((y) => y.id === id)!;
          x.state = "done";
          x.answer = "Seen";
          x.doneAt = NOW.time;
        });
        openChart(c.patient, "overview");
      },
      toggleJob: (id) => {
        const j = s.jobs.find((x) => x.id === id);
        if (!j) return;
        mut((d) => {
          const x = d.jobs.find((y) => y.id === id)!;
          x.done = x.done ? undefined : NOW.time;
        });
        say(j.done ? `Open again: ${j.text}` : `Done: ${j.text}`);
      },
      addJob: (pid, text, who) => {
        const to: DoctorId =
          who ??
          (me.grade === "intern"
            ? me.id
            : (Object.values(s.doctors).find((d) => d.grade === "intern" && d.week[0] !== "Off")
                ?.id ?? me.id));
        mut((d) => {
          d.seq += 1;
          d.jobs.push({ id: `j-${d.seq}`, patient: pid, text, who: to, from: `round ${NOW.time}` });
        });
        say(`Job for ${shortDr(to)}: ${text}`);
        return to;
      },
      addNote: (pid, kind, text) => mut((d) => draftNote(d, pid, me.id, kind, text)),
      countersign: (pid, name) => {
        mut((d) => {
          const r = d.rxWaiting.find((x) => x.patient === pid && x.name === name);
          if (!r || r.countersigned) return;
          r.countersigned = true;
          d.seq += 1;
          const m = [...d.charts[pid].regular, ...d.charts[pid].asNeeded].find(
            (x) => x.name === name,
          );
          patientOf(d, pid).dueMeds.push({
            id: `due-${d.seq}`,
            name,
            route: m?.route ?? "by mouth",
            time: NOW.time,
            status: "due",
          });
        });
        say(`${name} countersigned · the nurse can give it now`);
      },
    };
    // The desk is rebuilt whenever what it reads changes; `toasts.push` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, page, chart, me]);

  const { mut, say, go, openChart } = desk;
  const unseen = s.patients.flatMap(unseenLabs).length;
  const mine = openCalls(s, me.id).length;
  const oc = onCall(s);
  const count = (n: number) => n || undefined;
  const simulateCall = () => {
    const free = s.patients.filter((p) => !openCalls(s).some((c) => c.patient === p.id));
    if (!free.length) {
      say("Every patient already has an open call");
      return;
    }
    const p = free[s.seq % free.length]!;
    const why = SIM_CALL_REASONS[(s.seq * 3) % SIM_CALL_REASONS.length]!;
    const to =
      me.grade === "cons" || me.grade === "hod"
        ? (Object.values(s.doctors).find((d) => d.grade === "mo")?.id ?? me.id)
        : me.id;
    const n = scoreOf(p).score;
    mut((d) => {
      d.seq += 1;
      d.calls.push({
        id: `sim-${d.seq}`,
        patient: p.id,
        from: p.nurse,
        to,
        atMin: NOW.clockMin,
        urgency: n >= 7 ? "now" : n >= 5 ? "30" : "free",
        why,
        state: "open",
      });
    });
    say(
      `${nurseFirst(p.nurse)} is calling ${to === me.id ? "you" : shortDr(to)} about ${p.bed} ${firstName(p)}: ${why}`,
    );
  };

  const body = () => {
    switch (page) {
      case "home":
        return <HomePage />;
      case "clerk":
        // Kept mounted below, so leaving the page does not lose the clerking.
        return null;
      case "round":
        return <RoundPage />;
      case "schedule":
        return <SchedulePage />;
      case "calls":
        return <CallsPage />;
      case "results":
        return <ResultsPage />;
      case "jobs":
        return <JobsPage />;
      case "consults":
        return <ConsultsPage />;
      case "rx":
        return <RxPage />;
      case "discharge":
        return <DischargePage />;
      case "handover":
        return <HandoverPage />;
      case "rota":
        return <RotaPage />;
      case "calendar":
        return <CalendarPage />;
      case "line":
      case "tests":
      case "notes":
      case "screen":
        return <ClinicPage c={clinic} page={page} onClerk={openClerk} />;
      case "chart":
        return chart ? (
          <ChartPage
            key={chart.pid}
            pid={chart.pid}
            tab={chart.tab}
            onTab={(tab) => setChart({ pid: chart.pid, tab })}
            onBack={() => go(back)}
          />
        ) : null;
    }
  };
  const close = () => setDlg(null);
  const nav = (id: Exclude<Page, "chart">, n?: number) => ({
    id,
    label: PAGE_TITLE[id],
    icon: pageIcon(id),
    count: n,
  });
  const inClinic = where === "clinic";
  const clerking = clinic.s.pts.find((p) => p.id === clerkPid);
  /** The clerking desk follows the person in the room: it opens for whoever is with the doctor. */
  const openClerk = () => {
    const p = clinic.current;
    if (p && p.id !== clerkPid) {
      clerkFor(clerkSubject(p));
      setClerkPid(p.id);
    }
    go("clerk");
  };
  const here: Exclude<Page, "chart"> = page !== "chart" ? page : back === "chart" ? "home" : back;
  /* Pages with no title of their own get one here, so every page opens on its coloured icon. */
  const bare: Partial<Record<Page, string>> = {
    clerk: inClinic
      ? `${CLINIC.name} · ${clerking ? clerking.name : "no one is with you"}`
      : `${WARD.name} · new admission`,
    calls: `${WARD.name} · calls from the nurses`,
    results: `${WARD.name} · results and tests`,
    jobs: `${WARD.name} · jobs from the round`,
    consults: `${WARD.name} · asked of your team and by it`,
    rx: `${WARD.name} · charts and countersigns`,
    line: `${CLINIC.name} · ${CLINIC.room} · ${CLINIC.hours}`,
    tests: `${CLINIC.name} · people away for tests, and results to review`,
    notes: `${CLINIC.name} · visits finished today`,
    screen: `${CLINIC.name} · what the waiting room is shown`,
  };
  const teamGroup = {
    title: "Team",
    hue: PAGE_HUE.rota,
    items: [nav("schedule"), nav("rota", count(rotaNeedsMe(s, me))), nav("calendar")],
  };

  return (
    <DeskContext.Provider value={desk}>
      <div className="bg-tk-bg font-tk text-ui text-tk-ink flex min-h-dvh flex-col antialiased [&>div:first-child]:flex-1">
        <AppShell
          fill
          collapsed={rail}
          nav={
            <SideNav
              label="Doctor desk"
              mark={inClinic ? "OP" : "3B"}
              title={inClinic ? CLINIC.name : WARD.name}
              sub={inClinic ? `${CLINIC.room} · ${CLINIC.hours}` : WARD.department}
              collapsed={rail}
              onCollapse={(v) => {
                setRail(v);
                try {
                  localStorage.setItem("tk-ward-rail", v ? "1" : "0");
                } catch {
                  /* A convenience only; the desk works without it. */
                }
              }}
              search={{
                label: inClinic ? "Find a clinic patient" : "Find a patient",
                kbd: "Ctrl K",
                onOpen: () => setPalette(true),
              }}
              footer={{
                name: me.name,
                role: `${GRADE_LABEL[me.grade]} · ${inClinic ? CLINIC.name : WARD.name}`,
                avatar: <Avatar name={me.name} size="s" hue="violet" />,
                status: (
                  <Tag state={inClinic && clinic.s.status.kind !== "in" ? "todo" : "live"}>
                    {inClinic
                      ? clinic.s.status.kind === "in"
                        ? "In room"
                        : clinic.s.status.kind === "break"
                          ? "Short break"
                          : "Called away"
                      : me.week[0] === "OC"
                        ? "On call"
                        : "On the ward"}
                  </Tag>
                ),
              }}
              current={page === "chart" ? back : page}
              onGo={(id) => (id === "clerk" && inClinic ? openClerk() : go(id as Page))}
              groups={
                inClinic
                  ? [
                      {
                        hue: PAGE_HUE.line,
                        items: [nav("line", count(clinic.line.length)), nav("clerk")],
                      },
                      {
                        title: "Inbox",
                        hue: PAGE_HUE.tests,
                        items: [
                          nav("tests", count(clinic.toReview.length)),
                          nav("notes", count(clinic.notesOwed.length)),
                        ],
                      },
                      { title: "Waiting room", hue: PAGE_HUE.screen, items: [nav("screen")] },
                      teamGroup,
                    ]
                  : [
                      {
                        hue: PAGE_HUE.home,
                        items: [
                          nav("home", s.patients.length),
                          nav("clerk", count(clerkingWaiting(s))),
                          nav("round", count(s.patients.filter((p) => !s.round.seen[p.id]).length)),
                        ],
                      },
                      {
                        title: "Inbox",
                        hue: PAGE_HUE.calls,
                        items: [
                          nav("calls", count(mine)),
                          nav("results", count(unseen)),
                          nav(
                            "jobs",
                            count(s.jobs.filter((j) => j.who === me.id && !j.done).length),
                          ),
                          nav(
                            "consults",
                            count(
                              s.consults.filter((r) => r.dir === "in" && r.state === "New").length,
                            ),
                          ),
                          nav("rx", count(s.rxWaiting.filter((r) => !r.countersigned).length)),
                        ],
                      },
                      {
                        title: "Leaving",
                        hue: PAGE_HUE.discharge,
                        items: [
                          nav(
                            "discharge",
                            count(s.discharges.filter((d) => d.state === "waiting").length),
                          ),
                          nav("handover"),
                        ],
                      },
                      teamGroup,
                    ]
              }
            />
          }
          top={
            <>
              <Breadcrumb
                items={[
                  inClinic ? CLINIC.name : WARD.name,
                  page === "chart" && chart ? patientOf(s, chart.pid).name : PAGE_TITLE[page],
                ]}
              />
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {NOW.label} · {NOW.time}
                {inClinic ? "" : ` · on call tonight ${shortDr(oc.id)}`}
              </span>
              <span className="ml-auto flex flex-wrap items-center gap-2">
                <Segments
                  label="Where you are working"
                  value={where}
                  onChange={(v) => go(v === "clinic" ? "line" : "home")}
                  options={[
                    { value: "ward", label: "Ward" },
                    { value: "clinic", label: "Clinic" },
                  ]}
                />
                <Popover
                  label="Demo controls"
                  align="end"
                  trigger={(t) => (
                    <Button {...t} size="s">
                      Demo · {shortDr(me.id)}
                    </Button>
                  )}
                >
                  {(shut) => (
                    <div className="flex w-72 flex-col gap-3 p-2">
                      <div className="flex flex-col gap-1">
                        <Label>Signed in as</Label>
                        <Select
                          aria-label="Signed in as"
                          value={s.user}
                          onChange={(e) => {
                            const key = e.target.value as UserKey;
                            mut((d) => {
                              d.user = key;
                            });
                            go("home");
                            say(
                              `Signed in as ${DOCTORS[USERS.find((u) => u.key === key)!.doctor].name}`,
                            );
                          }}
                        >
                          {USERS.map((u) => (
                            <option key={u.key} value={u.key}>
                              {DOCTORS[u.doctor].name} · {GRADE_LABEL[u.grade]}
                            </option>
                          ))}
                        </Select>
                        <span className="text-cap text-tk-ink-3">
                          On the real desk each person signs in with their own code.
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <Label>Theme</Label>
                        <Segments
                          label="Theme"
                          value={theme}
                          onChange={setTheme}
                          options={[
                            { value: "auto", label: "Auto" },
                            { value: "light", label: "Light" },
                            { value: "dark", label: "Dark" },
                          ]}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <Label>Simulate</Label>
                        <span className="flex flex-wrap gap-1.5">
                          <Button
                            size="s"
                            onClick={() => {
                              simulateCall();
                              shut();
                            }}
                          >
                            A call from a nurse
                          </Button>
                          <Button
                            size="s"
                            tone="ghost"
                            onClick={() => {
                              setS(seed(s.user));
                              setDlg(null);
                              clinic.reset();
                              clearClerkDrafts();
                              clerkFor(SAMPLE_SUBJECT);
                              setClerkPid(null);
                              go(inClinic ? "line" : "home");
                              say("Desk reset");
                              shut();
                            }}
                          >
                            Reset the desk
                          </Button>
                        </span>
                      </div>
                    </div>
                  )}
                </Popover>
              </span>
            </>
          }
        >
          <div className={cx("@container flex flex-col gap-3", PLACE[PAGE_HUE[here]])}>
            {bare[page] ? (
              <PageHeader
                icon={pageIcon(page as Exclude<Page, "chart">, "m")}
                title={PAGE_TITLE[page]}
                context={bare[page]}
              >
                {page === "line" && !clinic.current && !clinic.calling && clinic.line[0] ? (
                  <Button
                    tone="primary"
                    disabledReason={clinic.canCall ? undefined : "Calls are paused."}
                    onClick={clinic.callNext}
                  >
                    Call next: {clinic.line[0].name}
                  </Button>
                ) : null}
              </PageHeader>
            ) : null}
            {page === "line" && mine ? (
              <Banner
                tone="accent"
                title={`${WARD.name} is calling you`}
                action={
                  <Button size="s" onClick={() => go("calls")}>
                    See the calls
                  </Button>
                }
              >
                {mine} open {mine === 1 ? "call" : "calls"} from the ward nurses.
              </Banner>
            ) : null}
            {page === "home" ? (
              <>
                {clinic.line.length && !clinic.s.ended ? (
                  <Banner
                    title={`Your clinic: ${clinic.line.length} waiting in ${CLINIC.name}`}
                    action={
                      <Button size="s" onClick={() => go("line")}>
                        Go to the clinic line
                      </Button>
                    }
                  >
                    {clinic.current
                      ? `${clinic.current.name} is with you in ${CLINIC.room}.`
                      : "No one is in the room with you."}
                  </Banner>
                ) : null}
                <FromClinic
                  c={clinic}
                  freeBed={freeBed(s)}
                  onBed={(id, bed) => {
                    mut((d) => {
                      d.bedsHeld.push(bed);
                    });
                    clinic.bed(id, bed);
                  }}
                  onChart={() => openChart(NEW_ADMISSION, "overview")}
                />
              </>
            ) : null}
            {body()}
            {page === "clerk" && inClinic && !clerkPid ? (
              <Notice>
                No one is with you. Call the next person from the clinic line, then press Clerk: the
                clerking desk opens for whoever is in the room.
              </Notice>
            ) : null}
            {clerkOpened ? (
              <div hidden={page !== "clerk" || (inClinic && !clerkPid)}>
                <ClerkPage
                  notice={
                    inClinic
                      ? `The full clerking for ${clerking?.name ?? "the person with you"}: history, examination, impression, tests, prescribing and the plan. Signed with Admit, they go to ${WARD.name}; signed with Discharge or Refer, you finish the visit on the clinic line.`
                      : undefined
                  }
                  pid={clerkPid ?? undefined}
                  blank={clerkPid !== null && clerkPid !== CLERK_ID}
                  onSigned={(kind, bed) => {
                    clinic.clerked(clerkPid ?? CLERK_ID, kind, bed);
                    if (kind !== "admit") go("line");
                  }}
                />
              </div>
            ) : null}
            <Notice>
              {inClinic && isClinic(page)
                ? "Sample clinic: the patients are invented and nothing is saved. Parts marked New are proposals for this prototype, not yet in the product"
                : WARD.footer}
              . Medicine names carry no dose: nothing here suggests one.
            </Notice>
          </div>
        </AppShell>

        {dlg?.kind === "rx" ? (
          <PrescribeDialog
            pid={dlg.pid}
            replace={dlg.replace}
            problem={dlg.problem}
            onClose={close}
          />
        ) : dlg?.kind === "order" ? (
          <OrderDialog pid={dlg.pid} problem={dlg.problem} onClose={close} />
        ) : dlg?.kind === "seen" ? (
          <SeenDialog pid={dlg.pid} lab={dlg.lab} onClose={close} />
        ) : dlg?.kind === "advice" ? (
          <AdviceDialog call={dlg.call} onClose={close} />
        ) : dlg?.kind === "callup" ? (
          <CallUpDialog pid={dlg.pid} call={dlg.call} onClose={close} />
        ) : dlg?.kind === "discharge" ? (
          <DischargeDialog pid={dlg.pid} onClose={close} />
        ) : dlg?.kind === "review" ? (
          <ReviewDialog pid={dlg.pid} onClose={close} />
        ) : null}

        <CommandPalette
          open={palette}
          onClose={() => setPalette(false)}
          placeholder="Search patients, beds and screens"
          empty="No patient, bed or screen matches"
          onRun={(id) => {
            setPalette(false);
            if (id.startsWith("go:")) go(id.slice(3) as Page);
            else if (id.startsWith("clinic:")) {
              go("line");
              clinic.ask({ kind: "record", id: id.slice(7) });
            } else openChart(id as PatientId);
          }}
          commands={[
            ...(inClinic
              ? clinic.s.pts.map((p) => ({
                  id: `clinic:${p.id}`,
                  label: p.name,
                  group: "Clinic patients",
                  hint: `${p.who} · ${p.reason}`,
                }))
              : s.patients.map((p) => ({
                  id: p.id,
                  label: `${p.bed} · ${p.name}`,
                  group: "Patients",
                  hint: `${p.who} · ${p.dx}`,
                }))),
            ...(Object.keys(PAGE_TITLE) as Page[])
              .filter((k) => k !== "chart")
              .map((k) => ({ id: `go:${k}`, label: PAGE_TITLE[k], group: "Screens" })),
          ]}
        />
        <ToastRegion items={toasts.items} onDismiss={toasts.dismiss} />
      </div>
    </DeskContext.Provider>
  );
}

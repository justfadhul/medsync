/**
 * Patients (real workspace: /pharmacy/patients/*): Reminders. Immunisation lives in `pharmacy-immunisation.tsx`;
 * Inpatients and Outpatients in `pharmacy-wardpts.tsx`. When each message goes is a signed rule.
 */
import type { SmsRule } from "./pharmacy-data";
import { useState } from "react";
import { MessageSquareIcon } from "lucide-react";

import { Button, ICON, SwitchRow, Tag } from "@/components/tether-kit";
import { FormDialog, Line, Lines, Panel, TextField, Views } from "./desk-frame";
import { PTS } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { ptLine } from "./pharmacy-parts";

/* ─── Reminders ─────────────────────────────────────────────────────────────────────────────────────── */

const SMS_WORD = { scheduled: "Scheduled", sent: "Sent", held: "Held", opted_out: "Opted out" };

export function RemindersPage() {
  const { s, mut, say, view, setView } = usePharm();
  const v = view("reminders", "today") as "today" | "rules";
  const [edit, setEdit] = useState<SmsRule | null>(null);
  const [words, setWords] = useState("");
  const scheduled = s.sms.filter((m) => m.status === "scheduled");
  const send = (ids: string[]) =>
    mut((d) => {
      for (const m of d.sms) if (ids.includes(m.id)) m.status = "sent";
    });
  return (
    <>
      <Views
        label="Reminders views"
        value={v}
        onChange={(x) => setView("reminders", x)}
        tabs={[
          { value: "today", label: "Today's messages", count: scheduled.length },
          { value: "rules", label: "Rules" },
        ]}
      />
      {v === "today" ? (
        <Panel
          title="Today's messages"
          count={s.sms.length}
          aside="Nothing is sent from this preview"
          actions={
            <Button
              size="s"
              tone="primary"
              disabledReason={scheduled.length ? undefined : "No messages are scheduled"}
              onClick={() => {
                send(scheduled.map((m) => m.id));
                say(`${scheduled.length} messages marked as sent`);
              }}
            >
              Send all scheduled
            </Button>
          }
        >
          <Lines label="Today's messages">
            {s.sms.map((m) => (
              <Line
                key={m.id}
                title={m.rule}
                note={`${m.who ?? ptLine(m.pt)}${m.note ? ` · ${m.note}` : ""}`}
                tags={
                  <Tag
                    state={
                      m.status === "sent" ? "done" : m.status === "scheduled" ? "doing" : "todo"
                    }
                  >
                    {SMS_WORD[m.status]}
                  </Tag>
                }
                action={
                  m.status === "scheduled" ? (
                    <Button
                      size="s"
                      onClick={() => {
                        send([m.id]);
                        say(
                          `Message to ${m.who?.split(" · ")[0] ?? PTS[m.pt]!.name} marked as sent`,
                        );
                      }}
                    >
                      Send now
                    </Button>
                  ) : undefined
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : (
        <Panel title="Rules" count={s.smsRules.length} pad>
          {s.smsRules.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1 basis-64">
                <SwitchRow
                  icon={<MessageSquareIcon {...ICON} className="size-4" />}
                  title={r.title}
                  note={r.when}
                  checked={r.on}
                  onChange={(on) =>
                    mut((d) => {
                      d.smsRules.find((x) => x.id === r.id)!.on = on;
                    })
                  }
                />
              </div>
              <Button
                size="s"
                onClick={() => {
                  setWords(r.words);
                  setEdit(r);
                }}
              >
                Wording
              </Button>
            </div>
          ))}
          <p className="text-cap text-tk-ink-3 m-0">
            When each message goes is a signed rule. An opted-out number is never sent to.
          </p>
        </Panel>
      )}
      <FormDialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title={`Wording: ${edit?.title ?? ""}`}
        description="Saved as a draft. Patient wording is signed before it is sent."
        submit="Save the draft"
        missing={words.trim().length < 10 ? "Write the message first" : undefined}
        onSubmit={() => {
          mut((d) => {
            d.smsRules.find((x) => x.id === edit!.id)!.words = words.trim();
          });
          say("Wording saved as a draft.");
          setEdit(null);
        }}
      >
        <TextField label="Message" value={words} onChange={setWords} rows={4} />
      </FormDialog>
    </>
  );
}

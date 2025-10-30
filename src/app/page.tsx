"use client";

import { useMemo, useState } from "react";

type DelayMode = "immediate" | "hours" | "days";

type SequenceStep = {
  id: string;
  internalName: string;
  subject: string;
  previewText: string;
  contentHtml: string;
  delayMode: DelayMode;
  delayValue: number;
};

type ResultMessage =
  | {
      ok: true;
      flowId: string;
      createdSteps: string[];
      issues: Array<{ step: string; error: string }>;
    }
  | {
      ok: true;
      dryRun: true;
      summary: {
        name: string;
        steps: number;
        recipients: string;
      };
    }
  | {
      ok: false;
      message: string;
      issues?: unknown;
      errors?: unknown;
    };

const TIMEZONES = [
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Australia/Sydney",
  "Asia/Singapore",
];

const DELAY_OPTIONS: Array<{ value: DelayMode; label: string }> = [
  { value: "immediate", label: "Immediately" },
  { value: "hours", label: "After Hours" },
  { value: "days", label: "After Days" },
];

function createBlankStep(order: number): SequenceStep {
  return {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `step-${order}-${Math.random().toString(16).slice(2)}`,
    internalName: `Email ${order}`,
    subject: `Touchpoint ${order}: `,
    previewText: "",
    contentHtml: `<h1>Welcome to step ${order}</h1><p>Replace with your content.</p>`,
    delayMode: order === 1 ? "immediate" : "days",
    delayValue: order === 1 ? 0 : 1,
  };
}

export default function Home() {
  const [sequenceName, setSequenceName] = useState("New Welcome Sequence");
  const [description, setDescription] = useState(
    "High-intent nurture flow for new subscribers."
  );
  const [fromName, setFromName] = useState("Brand Team");
  const [fromEmail, setFromEmail] = useState("team@example.com");
  const [targetSegmentId, setTargetSegmentId] = useState("");
  const [timezone, setTimezone] = useState(TIMEZONES[0] ?? "America/New_York");
  const [steps, setSteps] = useState<SequenceStep[]>([
    createBlankStep(1),
    createBlankStep(2),
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<ResultMessage | null>(null);
  const [dryRun, setDryRun] = useState(false);

  const cadenceSummary = useMemo(() => {
    const totalDays = steps.reduce((acc, step) => {
      if (step.delayMode === "days") return acc + step.delayValue;
      if (step.delayMode === "hours") return acc + step.delayValue / 24;
      return acc;
    }, 0);
    return `${steps.length} touchpoints over ~${totalDays.toFixed(1)} days`;
  }, [steps]);

  function updateStep(id: string, updates: Partial<SequenceStep>) {
    setSteps((prev) =>
      prev.map((step) => (step.id === id ? { ...step, ...updates } : step))
    );
  }

  function addStep() {
    setSteps((prev) => [...prev, createBlankStep(prev.length + 1)]);
  }

  function removeStep(id: string) {
    setSteps((prev) => prev.filter((step) => step.id !== id));
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    setResult(null);

    try {
      const response = await fetch("/api/sequence", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sequenceName,
          description,
          fromName,
          fromEmail,
          targetSegmentId: targetSegmentId.trim() || undefined,
          timezone,
          steps: steps.map(
            ({ id, internalName, subject, previewText, contentHtml, delayMode, delayValue }) => ({
              id,
              internalName,
              subject,
              previewText,
              contentHtml,
              delay: {
                mode: delayMode,
                value: delayValue,
              },
            })
          ),
          dryRun,
        }),
      });

      const data = (await response.json()) as ResultMessage;
      setResult(data);
    } catch (error) {
      setResult({
        ok: false,
        message:
          error instanceof Error ? error.message : "Unexpected error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 pb-16 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Klaviyo Flow Orchestrator
            </p>
            <h1 className="text-2xl font-semibold text-white">
              Build & ship automated sequences without leaving this dashboard.
            </h1>
          </div>
          <div className="hidden items-center gap-4 text-sm md:flex">
            <span className="rounded-full border border-slate-700 bg-slate-900 px-4 py-2">
              {cadenceSummary}
            </span>
            <button
              type="button"
              onClick={addStep}
              className="rounded-full bg-emerald-400 px-4 py-2 font-medium text-emerald-950 transition hover:bg-emerald-300"
            >
              Add touchpoint
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-8 flex max-w-6xl flex-col gap-10 px-6">
        <section className="grid gap-8 lg:grid-cols-[2fr,1fr]">
          <div className="space-y-8 rounded-3xl border border-slate-800 bg-slate-900/60 p-8 shadow-xl shadow-slate-950/40">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-300">
                  Sequence Name
                </label>
                <input
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  value={sequenceName}
                  onChange={(event) => setSequenceName(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-300">
                  Timezone
                </label>
                <select
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                >
                  {TIMEZONES.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-300">
                  From Name
                </label>
                <input
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  value={fromName}
                  onChange={(event) => setFromName(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-300">
                  From Email
                </label>
                <input
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  value={fromEmail}
                  onChange={(event) => setFromEmail(event.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-300">
                Target Segment ID (optional)
              </label>
              <input
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                placeholder="seg_..."
                value={targetSegmentId}
                onChange={(event) => setTargetSegmentId(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-300">
                Narrative + Conversion Goal
              </label>
              <textarea
                className="h-28 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm leading-6 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
          </div>

          <aside className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/60 p-8 shadow-xl shadow-slate-950/40">
            <h2 className="text-lg font-semibold text-white">
              Execution overview
            </h2>
            <p className="text-sm text-slate-400">
              Validate your inputs, optionally run a dry-run to preview the API
              payload, then ship the sequence into Klaviyo in one click.
            </p>
            <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-200">
                  Dry run (validation only)
                </p>
                <p className="text-xs text-slate-400">
                  When enabled, no data is pushed to Klaviyo.
                </p>
              </div>
              <label className="relative inline-flex cursor-pointer items-center">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={dryRun}
                  onChange={() => setDryRun((value) => !value)}
                />
                <div className="h-6 w-11 rounded-full bg-slate-700 transition peer-checked:bg-emerald-400" />
                <span className="absolute left-[4px] top-[4px] h-4 w-4 rounded-full bg-white transition peer-checked:translate-x-5" />
              </label>
            </div>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-400 px-5 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Orchestrating..." : "Create sequence in Klaviyo"}
            </button>
            <div className="rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-xs text-slate-300">
              <p className="font-semibold text-slate-200">What happens next?</p>
              <ol className="mt-2 space-y-2 text-slate-400">
                <li>1. Flow drafted inside Klaviyo with your metadata.</li>
                <li>2. Email touchpoints created as flow messages.</li>
                <li>3. Optional delays chained after each message.</li>
              </ol>
            </div>
          </aside>
        </section>

        <section>
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">Sequence steps</h2>
            <button
              type="button"
              onClick={addStep}
              className="rounded-full border border-emerald-500/40 px-4 py-2 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/10"
            >
              Add step
            </button>
          </div>

          <div className="space-y-6">
            {steps.map((step, index) => (
              <div
                key={step.id}
                className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/50 p-6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
                      Touchpoint {index + 1}
                    </p>
                    <input
                      className="mt-2 w-full rounded-lg border border-transparent bg-transparent text-lg font-semibold text-white outline-none focus:border-emerald-500/50 focus:bg-slate-900 focus:px-2"
                      value={step.internalName}
                      onChange={(event) =>
                        updateStep(step.id, {
                          internalName: event.target.value,
                        })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="rounded-full border border-slate-800 px-3 py-1 text-xs text-slate-400 transition hover:border-red-500/60 hover:text-red-300"
                    onClick={() => removeStep(step.id)}
                    disabled={steps.length <= 1}
                  >
                    Remove
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-slate-400">
                      Subject
                    </label>
                    <input
                      className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
                      value={step.subject}
                      onChange={(event) =>
                        updateStep(step.id, { subject: event.target.value })
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-slate-400">
                      Preview text
                    </label>
                    <input
                      className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
                      value={step.previewText}
                      onChange={(event) =>
                        updateStep(step.id, { previewText: event.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-slate-400">
                    Email markup (HTML allowed)
                  </label>
                  <textarea
                    className="h-40 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm leading-6 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
                    value={step.contentHtml}
                    onChange={(event) =>
                      updateStep(step.id, { contentHtml: event.target.value })
                    }
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-slate-400">
                      Send timing
                    </label>
                    <div className="flex items-center gap-3">
                      <select
                        className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
                        value={step.delayMode}
                        onChange={(event) =>
                          updateStep(step.id, {
                            delayMode: event.target.value as DelayMode,
                          })
                        }
                      >
                        {DELAY_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      {step.delayMode !== "immediate" && (
                        <input
                          type="number"
                          min={step.delayMode === "hours" ? 1 : 0}
                          className="w-24 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
                          value={step.delayValue}
                          onChange={(event) =>
                            updateStep(step.id, {
                              delayValue: Number(event.target.value),
                            })
                          }
                        />
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-400">
                    {step.delayMode === "immediate"
                      ? "This email fires as soon as the contact enters the flow."
                      : `Wait ${step.delayValue} ${step.delayMode} before sending.`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6">
            <h3 className="text-lg font-semibold text-white">Sequence preview</h3>
            <div className="mt-4 space-y-4">
              {steps.map((step, index) => (
                <div
                  key={step.id}
                  className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4"
                >
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
                    Step {index + 1}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-200">
                    {step.subject || "Untitled email"}
                  </p>
                  <p className="text-xs text-slate-400">{step.previewText}</p>
                  <div className="mt-3 rounded-lg border border-slate-900 bg-slate-950/60 p-3 text-xs text-slate-300">
                    <div
                      dangerouslySetInnerHTML={{ __html: step.contentHtml }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6">
            <h3 className="text-lg font-semibold text-white">API response</h3>
            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/80 p-4 text-xs text-slate-300">
              {result ? (
                <pre className="whitespace-pre-wrap break-words text-emerald-200">
                  {JSON.stringify(result, null, 2)}
                </pre>
              ) : (
                <p className="text-slate-500">
                  Submit the flow to view the Klaviyo response payload.
                </p>
              )}
            </div>
            <p className="mt-4 text-xs text-slate-400">
              Having issues? Ensure your API key has{" "}
              <span className="text-slate-200">Flows: Write</span> permissions
              and the segment ID exists in Klaviyo. All requests are sent via
              secure serverless functions packaged with this Next.js app.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

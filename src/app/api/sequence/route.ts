import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const BASE_URL = "https://a.klaviyo.com/api";
const API_REVISION = "2024-06-15";

const delaySchema = z.object({
  mode: z.enum(["immediate", "hours", "days"]),
  value: z.number().int().min(0).max(365).default(0),
});

const stepSchema = z.object({
  id: z.string(),
  internalName: z.string().min(1),
  subject: z.string().min(1),
  previewText: z.string().optional().default(""),
  contentHtml: z.string().min(1),
  delay: delaySchema,
});

const sequenceSchema = z.object({
  sequenceName: z.string().min(1),
  description: z.string().optional().default(""),
  targetSegmentId: z.string().optional(),
  timezone: z.string().min(1),
  fromName: z.string().min(1),
  fromEmail: z.string().email(),
  steps: z.array(stepSchema).min(1),
  dryRun: z.boolean().optional().default(false),
});

type KlaviyoResponse<T = unknown> = {
  data?: T;
  errors?: Array<{ code: string; detail?: string; title?: string }>;
};

async function klaviyoRequest<T>(
  path: string,
  apiKey: string,
  init: RequestInit
): Promise<KlaviyoResponse<T>> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Klaviyo-API-Key ${apiKey}`,
      revision: API_REVISION,
      ...(init.headers ?? {}),
    },
  });

  const text = await response.text();
  let data: KlaviyoResponse<T>;

  try {
    data = text ? (JSON.parse(text) as KlaviyoResponse<T>) : {};
  } catch {
    data = { errors: [{ code: "invalid_json", detail: text }] };
  }

  if (!response.ok) {
    if (!data.errors) {
      data.errors = [
        {
          code: `http_${response.status}`,
          detail: text || response.statusText,
        },
      ];
    }
  }

  return data;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.KLAVIYO_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Missing KLAVIYO_API_KEY environment variable. Add it to deploy.",
      },
      { status: 500 }
    );
  }

  const parseResult = sequenceSchema.safeParse(await request.json());

  if (!parseResult.success) {
    return NextResponse.json(
      {
        ok: false,
        message: "Invalid payload",
        issues: parseResult.error.flatten(),
      },
      { status: 400 }
    );
  }

  const payload = parseResult.data;

  if (payload.dryRun) {
    return NextResponse.json(
      {
        ok: true,
        dryRun: true,
        summary: {
          name: payload.sequenceName,
          steps: payload.steps.length,
          recipients: payload.targetSegmentId ?? "Manual / API triggered",
        },
      },
      { status: 200 }
    );
  }

  const flowResponse = await klaviyoRequest<{ id: string }>(
    "/flows/",
    apiKey,
    {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "flow",
          attributes: {
            name: payload.sequenceName,
            status: "draft",
            description: payload.description ?? "",
            timezone: payload.timezone,
            channel: "email",
          },
        },
      }),
    }
  );

  if (!flowResponse.data || flowResponse.errors?.length) {
    return NextResponse.json(
      {
        ok: false,
        message: "Failed to create flow",
        errors: flowResponse.errors,
      },
      { status: 502 }
    );
  }

  const flowId = flowResponse.data.id;
  const createdStepIds: string[] = [];
  const issues: Array<{ step: string; error: string }> = [];

  for (const step of payload.steps) {
    const messageResponse = await klaviyoRequest<{ id: string }>(
      "/flow-messages/",
      apiKey,
      {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "flow-message",
            attributes: {
              name: step.internalName,
              channel: "email",
              subject: step.subject,
              preview_text: step.previewText ?? "",
              from_name: payload.fromName,
              from_email: payload.fromEmail,
              content: {
                html: step.contentHtml,
              },
              status: "draft",
            },
            relationships: {
              flow: {
                data: {
                  type: "flow",
                  id: flowId,
                },
              },
            },
          },
        }),
      }
    );

    if (!messageResponse.data || messageResponse.errors?.length) {
      issues.push({
        step: step.internalName,
        error:
          messageResponse.errors?.map((e) => e.detail || e.title).join(", ") ??
          "Unknown error",
      });
      continue;
    }

    const messageId = messageResponse.data.id;
    createdStepIds.push(messageId);

    if (step.delay.mode !== "immediate") {
      const delayHours =
        step.delay.mode === "days" ? step.delay.value * 24 : step.delay.value;

      const delayResponse = await klaviyoRequest(
        "/flow-actions/",
        apiKey,
        {
          method: "POST",
          body: JSON.stringify({
            data: {
              type: "flow-action",
              attributes: {
                action_type: "time-delay",
                delay_duration: delayHours,
                delay_duration_unit: "hour",
              },
              relationships: {
                flow: {
                  data: { type: "flow", id: flowId },
                },
                parent: {
                  data: { type: "flow-message", id: messageId },
                },
              },
            },
          }),
        }
      );

      if (delayResponse.errors?.length) {
        issues.push({
          step: `${step.internalName} (delay)`,
          error: delayResponse.errors
            .map((err) => err.detail || err.title)
            .join(", "),
        });
      }
    }
  }

  return NextResponse.json(
    {
      ok: issues.length === 0,
      flowId,
      createdSteps: createdStepIds,
      issues,
    },
    { status: issues.length ? 207 : 200 }
  );
}

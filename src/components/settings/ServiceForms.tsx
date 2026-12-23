"use client";

import { useState, useTransition } from "react";
import {
  removeService,
  saveService,
  testService,
  type SettingsResult,
} from "@/app/settings/actions";
import { useLiveStatus } from "@/components/useLiveStatus";
import type { ServiceSettings } from "@/lib/config/services";
import { SERVICES, type ServiceInfo } from "@/lib/integrations/services";
import type { CheckResult } from "@/lib/integrations/types";
import { button, input } from "./styles";

export function ServiceForms({ settings }: { settings: ServiceSettings[] }) {
  const { services, refresh } = useLiveStatus();

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      {SERVICES.map((info) => {
        const saved = settings.find((s) => s.id === info.id);
        if (!saved) return null;
        return (
          <ServiceForm
            key={info.id}
            info={info}
            saved={saved}
            live={services?.find((s) => s.id === info.id)?.check ?? null}
            onChanged={refresh}
          />
        );
      })}
    </div>
  );
}

interface ServiceFormProps {
  info: ServiceInfo;
  saved: ServiceSettings;
  /** Current state of the saved settings, null while unknown */
  live: CheckResult | null;
  onChanged: () => void;
}

function ServiceForm({ info, saved, live, onChanged }: ServiceFormProps) {
  const [url, setUrl] = useState(saved.url);
  const [apiKey, setApiKey] = useState("");
  const [internalLink, setInternalLink] = useState(saved.internalLink);
  const [externalLink, setExternalLink] = useState(saved.externalLink);
  const [result, setResult] = useState<SettingsResult | null>(null);
  const [busy, setBusy] = useState("");
  const [pending, startTransition] = useTransition();

  const configured = saved.url !== "" || saved.hasKey;

  function run(
    label: string,
    action: () => Promise<SettingsResult>,
    onSaved?: () => void,
  ) {
    setBusy(label);
    setResult(null);
    startTransition(async () => {
      let next: SettingsResult;
      try {
        next = await action();
      } catch {
        next = {
          error:
            "That didn't go through. dan-land may have restarted or updated: reload and try again.",
        };
      }
      startTransition(() => {
        setResult(next);
        if ("saved" in next && next.saved) {
          onSaved?.();
          onChanged();
        }
      });
    });
  }

  const draft = { url, apiKey, internalLink, externalLink };
  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setResult(null);
  };

  return (
    <form
      aria-label={info.name}
      onSubmit={(e) => {
        e.preventDefault();
        run(
          "Saving…",
          () => saveService(info.id, draft),
          () => setApiKey(""),
        );
      }}
      className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-zinc-100">{info.name}</h2>
        <LiveBadge configured={configured} live={live} />
      </header>

      {saved.envManaged && (
        <p className="rounded-lg bg-zinc-800/60 px-3 py-2 text-xs text-zinc-400">
          These come from this container&apos;s environment variables. Clear{" "}
          <Code>{info.id.toUpperCase()}_URL</Code>
          {info.keyHint !== null && (
            <>
              {" "}
              and <Code>{info.id.toUpperCase()}_API_KEY</Code>
            </>
          )}{" "}
          there to edit them here.
        </p>
      )}

      <Field
        label="URL"
        hint="As seen from the server: a container name or LAN address."
        value={url}
        onChange={edit(setUrl)}
        placeholder={info.urlExample}
        disabled={saved.envManaged}
      />
      {info.keyHint !== null && (
        <Field
          label="API key"
          hint={`In ${info.name}: ${info.keyHint}`}
          value={apiKey}
          onChange={edit(setApiKey)}
          placeholder={
            saved.hasKey ? "Saved. Leave blank to keep it." : "Paste the key"
          }
          disabled={saved.envManaged}
          secret
        />
      )}
      <Field
        label="Internal link — LAN (optional)"
        hint="Where “open ↗” goes in LAN mode. Leave blank to use the URL above."
        value={internalLink}
        onChange={edit(setInternalLink)}
        placeholder="http://192.168.1.10:…"
      />
      <Field
        label="External link — Tailscale (optional)"
        hint="Where “open ↗” goes in Tailscale mode."
        value={externalLink}
        onChange={edit(setExternalLink)}
        placeholder="https://…"
      />

      <div aria-live="polite">
        {pending ? (
          <p className="text-sm text-zinc-400">{busy}</p>
        ) : (
          result && <ResultMessage result={result} />
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={button.primary}>
          Save
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run("Testing…", () => testService(info.id, draft))}
          className={button.secondary}
        >
          Test
        </button>
        {configured && !saved.envManaged && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!confirm(`Remove the saved ${info.name} settings?`)) return;
              run(
                "Removing…",
                () => removeService(info.id),
                () => {
                  setUrl("");
                  setApiKey("");
                  setInternalLink("");
                  setExternalLink("");
                },
              );
            }}
            className={`${button.quiet} ml-auto`}
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

function LiveBadge({
  configured,
  live,
}: {
  configured: boolean;
  live: CheckResult | null;
}) {
  const [dot, text, label] = !configured
    ? ["bg-zinc-600", "text-zinc-500", "Not configured"]
    : live === null
      ? ["animate-pulse bg-zinc-600", "text-zinc-500", "Checking…"]
      : live.ok
        ? ["bg-emerald-400", "text-emerald-300", "Connected"]
        : ["bg-red-400", "text-red-300", `Not working: ${live.label}`];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

function ResultMessage({ result }: { result: SettingsResult }) {
  if ("error" in result) {
    return <p className="text-sm text-red-300">{result.error}</p>;
  }
  const { saved, check } = result;
  if (!check) return <p className="text-sm text-zinc-300">Saved.</p>;
  if (check.ok) {
    return (
      <p className="text-sm text-emerald-300">
        {saved ? "Saved and connected" : "Connected"}
        {check.version && `, version ${check.version}`} ({check.latencyMs} ms).
      </p>
    );
  }
  return (
    <p className="text-sm text-red-300">
      {saved && "Saved, but it isn't working yet. "}
      {check.message}
    </p>
  );
}

// API keys are pasted in, never generated. A type="password" field makes password
// managers offer to generate or save one, so keys use a text field masked with
// CSS, plus each manager's opt-out: LastPass, 1Password, Bitwarden, Dashlane.
const ignoredByPasswordManagers = {
  "data-lpignore": "true",
  "data-1p-ignore": "true",
  "data-bwignore": "true",
  "data-form-type": "other",
};

interface FieldProps {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  secret?: boolean;
}

function Field({
  label,
  hint,
  value,
  onChange,
  placeholder,
  disabled,
  secret,
}: FieldProps) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm text-zinc-300">{label}</span>
      <input
        type="text"
        inputMode={secret ? undefined : "url"}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        {...(secret && ignoredByPasswordManagers)}
        className={`${input} ${secret && value ? "[-webkit-text-security:disc]" : ""}`}
      />
      <span className="block text-xs text-zinc-500">{hint}</span>
    </label>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="font-mono text-zinc-300">{children}</code>;
}

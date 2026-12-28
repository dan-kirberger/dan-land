import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ServiceForms } from "@/components/settings/ServiceForms";
import { SignInForm } from "@/components/settings/SignInForm";
import { WeatherForm } from "@/components/settings/WeatherForm";
import { button } from "@/components/settings/styles";
import { adminEnabled, isAdmin, isHttps } from "@/lib/auth/admin";
import { allServiceSettings } from "@/lib/config/services";
import { weatherSettings } from "@/lib/config/weather";
import { ConfigStoreError, readConfig } from "@/lib/config/store";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "Settings · dan-land" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  if (!adminEnabled()) {
    return (
      <Panel title="Settings are turned off">
        <p className="text-sm text-zinc-400">
          Set an{" "}
          <code className="font-mono text-zinc-200">ADMIN_PASSWORD</code>{" "}
          environment variable on the dan-land container and restart it. You
          can then add services here instead of in the container template.
        </p>
      </Panel>
    );
  }

  const insecure = !(await isHttps()) && (
    <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
      This page is on plain HTTP, so passwords and API keys cross your network
      unencrypted. Use the Tailscale https:// address if you can.
    </p>
  );

  if (!(await isAdmin())) {
    return (
      <Panel title="Settings">
        {insecure}
        <SignInForm />
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Settings</h1>
        <form action={signOutAction}>
          <button type="submit" className={button.secondary}>
            Sign out
          </button>
        </form>
      </div>
      {insecure}
      <StoreProblem />
      <WeatherForm saved={weatherSettings()} />
      <ServiceForms settings={allServiceSettings()} />
    </div>
  );
}

function StoreProblem() {
  try {
    readConfig();
    return null;
  } catch (err) {
    if (!(err instanceof ConfigStoreError)) throw err;
    return (
      <p
        role="alert"
        className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200"
      >
        {err.message} Saving is blocked so nothing gets overwritten. Fix or
        delete <code className="font-mono">settings.json</code> in the
        app&apos;s <code className="font-mono">config</code> folder.
      </p>
    );
  }
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
      <h1 className="text-lg font-semibold">{title}</h1>
      {children}
    </section>
  );
}

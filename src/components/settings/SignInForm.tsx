"use client";

import { useActionState } from "react";
import { signInAction } from "@/app/settings/actions";
import { button, input } from "./styles";

export function SignInForm() {
  const [error, action, pending] = useActionState(signInAction, null);

  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1.5 text-sm text-zinc-300">
        <span>Admin password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          className={input}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={button.primary}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

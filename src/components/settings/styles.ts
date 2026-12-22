export const input =
  "block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none disabled:border-zinc-800 disabled:text-zinc-500";

const base =
  "rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-default disabled:opacity-50";

export const button = {
  primary: `${base} bg-amber-500 text-zinc-950 hover:bg-amber-400`,
  secondary: `${base} border border-zinc-700 text-zinc-200 hover:bg-zinc-800`,
  quiet: `${base} text-zinc-500 hover:text-red-300`,
};

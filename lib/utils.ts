import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** O Supabase está configurado? (O .env.example copiado sem preencher conta como não.) */
export const hasEnvVars = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith("http") &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

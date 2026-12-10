// Server pieces of the sign-in and registration pages: they read `returnTo` from the search
// params (dynamic, so the page wraps them in <Suspense>) and hand the checked path to the form.

import { Skeleton } from "@/components/ui/skeleton";
import { routing } from "@/i18n/routing";
import { safeReturnTo } from "../lib/return-to";
import { LoginForm } from "./login-form";
import { RegisterForm } from "./register-form";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function returnToFrom(searchParams: SearchParams): Promise<string> {
  const { returnTo } = await searchParams;
  return safeReturnTo(returnTo, routing.locales);
}

export async function LoginSection({ searchParams }: { searchParams: SearchParams }) {
  return <LoginForm returnTo={await returnToFrom(searchParams)} />;
}

export async function RegisterSection({ searchParams }: { searchParams: SearchParams }) {
  return <RegisterForm returnTo={await returnToFrom(searchParams)} />;
}

/** The <Suspense> fallback: the card's size, so nothing jumps when the form arrives. */
export function AuthFormSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12 md:py-16">
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

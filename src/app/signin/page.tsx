import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <div className="mx-auto w-full max-w-sm pt-4">
      <Suspense>
        <AuthForm />
      </Suspense>
    </div>
  );
}

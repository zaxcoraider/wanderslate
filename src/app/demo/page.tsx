import type { Metadata } from "next";
import { DemoBook } from "@/components/demo-book";
import { demoBook } from "@/lib/demo-book";

export const metadata: Metadata = { title: "Sample storybook" };

// The no-login demo: a finished storybook anyone can flip through (judges included).
export default function DemoPage() {
  const book = demoBook();
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 lg:max-w-6xl print:max-w-none print:p-0">
      <div className="print:hidden">
        <p className="text-xs text-slate">Mystery · Kyoto · sample storybook</p>
        <h1 className="title text-2xl">{book.title}</h1>
      </div>
      <DemoBook book={book} />
    </div>
  );
}

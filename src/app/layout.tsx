import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Courier_Prime } from "next/font/google";
import { OfflineBanner } from "@/components/offline-banner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SPLASH_SCRIPT, Splash } from "@/components/splash";
import "./globals.css";

const courierPrime = Courier_Prime({
  variable: "--font-courier-prime",
  weight: ["400", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
});

const bigShoulders = Big_Shoulders({
  variable: "--font-big-shoulders",
  weight: ["700", "800"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Wanderslate: your trip is a movie", template: "%s · Wanderslate" },
  description:
    "Pick a place and a story style. Wanderslate writes the script across real landmarks, gives you a shot card for each spot, and turns your real photos into a storybook.",
};

export const viewport: Viewport = {
  themeColor: "#f6f8f7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${courierPrime.variable} ${bigShoulders.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
        <Splash overlay />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-paper focus:px-3 focus:py-2">
          Skip to content
        </a>
        <OfflineBanner />
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 pt-6 pb-20 sm:pt-10 print:p-0">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}

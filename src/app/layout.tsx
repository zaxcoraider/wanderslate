import { FILM_SCRIPT } from "@/lib/film-script";
import type { Metadata, Viewport } from "next";
import { Archivo, Big_Shoulders, Courier_Prime } from "next/font/google";
import { AuthLanding } from "@/components/auth-landing";
import { BottomNav } from "@/components/bottom-nav";
import { OfflineBanner } from "@/components/offline-banner";
import { ServiceWorker } from "@/components/service-worker";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SPLASH_SCRIPT, Splash } from "@/components/splash";
import { ACCOUNT_SCRIPT } from "@/lib/account-script";
import "./globals.css";

const courierPrime = Courier_Prime({
  variable: "--font-courier-prime",
  weight: ["400", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  preload: false,
});

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"] });

const bigShoulders = Big_Shoulders({
  variable: "--font-big-shoulders",
  weight: ["700", "800"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Wanderslate: your trip is a movie", template: "%s · Wanderslate" },
  description:
    "Pick a place and a story style. Wanderslate writes the script across real landmarks, gives you a shot card for each spot, and turns your real photos into a storybook and a short trailer.",
  // Link previews (chat apps, social sites). A generic image only: private trips never set their own.
  metadataBase: new URL("https://wanderslate.amplify.app"),
  openGraph: {
    type: "website",
    siteName: "Wanderslate",
    title: "Wanderslate: your trip is a movie",
    description: "A script across real landmarks, a shot card for every spot, and a storybook and short trailer made from your real photos.",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Wanderslate: your trip is a movie. We write the script." }],
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
};

export const viewport: Viewport = {
  themeColor: "#f6f8f7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${archivo.variable} ${courierPrime.variable} ${bigShoulders.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: FILM_SCRIPT + ";" + SPLASH_SCRIPT + ACCOUNT_SCRIPT }} />
        <Splash overlay />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:bg-paper focus:px-3 focus:py-2">
          Skip to content
        </a>
        <OfflineBanner />
        <ServiceWorker />
        <AuthLanding />
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-5 pt-6 pb-20 sm:pt-10 print:p-0">
          {children}
        </main>
        <SiteFooter />
        <BottomNav />
      </body>
    </html>
  );
}

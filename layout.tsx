import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";
import "./theme.css";
import "./theme-rebrand.css";
import "./rebrand-home.css";
import "./phase2-flow.css";
import "./hero-mobile.css";
import "./hero-rotator.css";
import "./app-shell.css";
import "./brand-highvalue.css";
import "./builders-theme.css";
import "./pricing-faq.css";
import "./story-pages.css";
import "./story-theme-fix.css";
import { CodeCascadePreloader } from "./components/CodeCascadePreloader";
import { PwaInstallPrompt } from "./components/PwaInstallPrompt";
import { MobileAppTabBar } from "./components/MobileAppTabBar";
import { ThemeProvider } from "./components/ThemeProvider";
import { PlatformTrackBeacon } from "./components/PlatformTrackBeacon";
import { Suspense } from "react";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-bricolage",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.BASE_URL ||
  "https://highvaluesolutions.net";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "gòke — From social presence to a web app you own",
    template: "%s · gòke",
  },
  description:
    "gòke builds a branded web app from your Instagram, LinkedIn or CV, with bookings, orders and enquiries built in. Preview free. Pay once to publish.",
  applicationName: "gòke",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "gòke",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    title: "gòke — From social presence to a web app you own",
    description:
      "Turn your online presence into an app people install. Preview free. ₦20,000 to launch.",
    type: "website",
    siteName: "gòke",
  },
  twitter: {
    card: "summary_large_image",
    title: "gòke — From social presence to a web app you own",
    description:
      "Turn your online presence into an app people install. Preview free. Pay once to publish.",
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0B0D12" },
    { media: "(prefers-color-scheme: light)", color: "#F7F5F0" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${bricolage.variable} ${inter.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var k='goke-theme';var t=localStorage.getItem(k);if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.setAttribute('data-theme',t);document.documentElement.style.colorScheme=t}catch(e){document.documentElement.setAttribute('data-theme','dark')}})();`,
          }}
        />
        <link
          rel="apple-touch-icon"
          href="/icons/apple-touch-icon.png"
          sizes="180x180"
        />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="apple-mobile-web-app-title" content="gòke" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        <ThemeProvider>
          <Suspense fallback={null}>
            <PlatformTrackBeacon />
          </Suspense>
          <CodeCascadePreloader />
          {children}
          <PwaInstallPrompt />
          <MobileAppTabBar />
        </ThemeProvider>
      </body>
    </html>
  );
}

import { Plus_Jakarta_Sans, Roboto, Roboto_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import Navbar from "@/components/Navbar";
import AuthenticatedPageShell from "@/components/layout/AuthenticatedPageShell";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const robotoMono = Roboto_Mono({
  variable: "--font-roboto-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata = {
  title: "Accrelith | Fractional Private Credit & CRE Marketplace",
  description:
    "Prototype platform for discovering asset-backed private debt and commercial real estate lending opportunities.",
};

const COLOR_SCHEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=s;}}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${roboto.variable} ${plusJakarta.variable} ${robotoMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200"
      >
        <a href="#main-content" className="skip-link visually-hidden">
          Skip to main content
        </a>
        <AuthProvider>
          <ToastProvider>
            <Navbar />
            <div id="main-content" className="flex-1 flex flex-col">
              <AuthenticatedPageShell>{children}</AuthenticatedPageShell>
            </div>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

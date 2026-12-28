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

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${roboto.variable} ${plusJakarta.variable} ${robotoMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#faf9fd] text-[#141416]">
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

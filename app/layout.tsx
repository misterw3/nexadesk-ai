import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NexaDesk AI — Multi-Tenant AI Business Assistant SaaS",
  description:
    "Deploy 24/7 AI business assistants grounded in your company knowledge across your website chat widget and Telegram bot.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans selection:bg-violet-500/30 selection:text-violet-100">
        {children}
      </body>
    </html>
  );
}

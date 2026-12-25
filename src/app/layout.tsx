import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Organiser",
  description: "Turn messy notes into summaries and tracked action items.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

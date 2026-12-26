import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sheetify — Visual Study Sheets SaaS",
  description:
    "Turn any PDF, slides, or photo of handwritten notes into structured study sheets with custom SVG diagrams, audio narration, mastery tracking, and active recall quizzes.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="paper-grid min-h-full flex flex-col font-sans text-[#1f2421]">
        {children}
      </body>
    </html>
  );
}

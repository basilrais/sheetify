import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sheetify — Turn Any Notes Into a Visual Study Sheet",
  description:
    "Upload a photo or PDF. Get clean diagrams, a quick quiz, and read-aloud audio.",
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

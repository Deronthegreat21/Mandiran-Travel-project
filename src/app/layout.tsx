import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SchoolHub — all your schoolwork in one place",
  description: "See grades, assignments and school emails from Canvas, Google Classroom, Aeries and more.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

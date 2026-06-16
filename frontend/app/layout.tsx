import type { Metadata } from "next";
import "./globals.css";


export const metadata: Metadata = {
  title: "Bulk Email App",
  description: "Bulk Email Sender Application Frontend Migrate to Next.js",
};

export default function RootLayout({children }: Readonly<{children: React.ReactNode;}>)
 {
  return (
    <html lang="en">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

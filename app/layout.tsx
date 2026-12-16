import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme";
import "./globals.css";

const description =
  "Every Formula 1 World Championship race since 1950: wins, reliability, qualifying, pit stops and title fights, updated after each race weekend. Built by Geryme Fernando.";

export const metadata: Metadata = {
  metadataBase: new URL("https://f1.gerymefernando.com"),
  title: "F1 Analytics | Every World Championship race since 1950",
  description,
  alternates: { canonical: "/" },
  authors: [{ name: "Geryme Fernando", url: "https://gerymefernando.com" }],
  openGraph: {
    type: "website",
    url: "https://f1.gerymefernando.com",
    title: "F1 Analytics by Geryme Fernando",
    description,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "F1 Analytics: era dominance and championship battles since 1950" }],
  },
  twitter: { card: "summary_large_image", title: "F1 Analytics by Geryme Fernando", description, images: ["/og.png"] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0e1c24" },
    { media: "(prefers-color-scheme: light)", color: "#f6f4ea" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");if(t==="light"||(!t&&matchMedia("(prefers-color-scheme: light)").matches))document.documentElement.classList.add("light")}catch(e){}`,
          }}
        />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}

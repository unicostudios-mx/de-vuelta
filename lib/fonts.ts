import { Bricolage_Grotesque, Inter } from "next/font/google";

// Identidad "Jacaranda" (2026-11-28): Bricolage Grotesque para títulos y la
// marca, Inter para todo lo demás. next/font las descarga en el build y las
// sirve desde la app: ninguna visita le pide nada a Google.
export const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const fontDisplay = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

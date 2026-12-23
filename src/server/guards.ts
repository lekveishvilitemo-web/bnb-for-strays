import "server-only";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getMember, type Member } from "./auth";

export function readLocale(locale: string) {
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return locale;
}

/** For pages: sends visitors who aren't signed in to the login page. */
export async function requireMember(locale: string): Promise<Member> {
  const valid = readLocale(locale);
  const member = await getMember();
  if (!member) return redirect({ href: "/account/login", locale: valid });
  return member;
}

/** Every admin page calls this itself. Other people see the normal "not found" page. */
export async function requireAdmin(locale: string) {
  const member = await requireMember(locale);
  if (member.role !== "admin") notFound();
}

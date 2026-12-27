import { redirect } from "next/navigation";
import { getSession, getStudentSession } from "@/lib/session";

export default async function RootPage() {
  if (await getSession()) redirect("/ogrenciler");
  if (await getStudentSession()) redirect("/ogrenci");
  redirect("/login");
}

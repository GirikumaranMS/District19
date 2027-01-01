import { redirect } from "next/navigation";
import { getActiveTechSession } from "@/lib/tech/auth";

export default async function TechIndexPage() {
  const { user } = await getActiveTechSession();
  if (user) {
    redirect("/tech/overview");
  }
  redirect("/tech/login");
}

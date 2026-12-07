import { redirect } from "next/navigation";
import { requireCurrentAdmin } from "@/server/auth/gates";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  try {
    await requireCurrentAdmin();
  } catch {
    redirect("/sign-in?error=access");
  }
  redirect("/admin/access");
}

import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/api/server";

/** Admin pages: everyone but admins gets a plain 404 (the backend refuses them too). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") notFound();
  return children;
}

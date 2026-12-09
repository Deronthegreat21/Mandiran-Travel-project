import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Nav } from "../nav";
import { DashboardView } from "./view";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/");
  return (
    <>
      <Nav user={session.user} />
      <main className="container">
        <DashboardView firstName={session.user.name?.split(" ")[0]} />
      </main>
    </>
  );
}

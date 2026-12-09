import Link from "next/link";
import type { Session } from "@/lib/session";

export function Nav({ user }: { user?: Session["user"] }) {
  return (
    <nav className="nav">
      <Link href={user ? "/dashboard" : "/"} className="brand">📚 SchoolHub</Link>
      {user && (
        <div className="links">
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/connections">Connections</Link>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {user.picture && <img className="avatar" src={user.picture} alt="" referrerPolicy="no-referrer" />}
          <form action="/api/auth/logout" method="post">
            <button className="btn small" type="submit">Sign out</button>
          </form>
        </div>
      )}
    </nav>
  );
}

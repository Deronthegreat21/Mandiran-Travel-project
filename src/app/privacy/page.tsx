import Link from "next/link";
import { Nav } from "../nav";

export const metadata = { title: "Privacy — SchoolHub" };

export default function Privacy() {
  return (
    <>
      <Nav />
      <main className="container" style={{ maxWidth: 760 }}>
        <h1>Privacy</h1>
        <p>SchoolHub shows your school information back to you. It is read-only and does not sell or share your data.</p>
        <h2>What we access</h2>
        <ul>
          <li><strong>Google profile</strong> (name, email, photo) to sign you in.</li>
          <li><strong>Google Classroom</strong>: your classes, assignments and your own submissions and grades (read-only).</li>
          <li><strong>Gmail</strong>: subjects, senders and previews of recent school-related messages (read-only). We never send, delete or change email.</li>
          <li><strong>Canvas, Aeries and calendar feeds</strong>: only if you connect them, using the token or link you provide.</li>
        </ul>
        <h2>Where it&apos;s stored</h2>
        <p>
          SchoolHub has no database. Your Google tokens and any connection details are encrypted and kept in a cookie in your
          own browser. School data is fetched live when you open the dashboard and is not saved on our servers.
        </p>
        <h2>Deleting your data</h2>
        <p>
          Use <strong>Connections → Delete everything &amp; revoke access</strong>, or remove SchoolHub at{" "}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a>.
        </p>
        <p>
          SchoolHub&apos;s use of information received from Google APIs adheres to the Google API Services User Data Policy,
          including the Limited Use requirements.
        </p>
        <p><Link href="/">← Back</Link></p>
      </main>
    </>
  );
}

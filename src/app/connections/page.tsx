import { redirect } from "next/navigation";
import { getConnections, getSession } from "@/lib/session";
import { DEFAULT_GMAIL_QUERY } from "@/lib/providers/gmail";
import { Nav } from "../nav";
import { appUrl } from "@/lib/google-auth";
import { makeConnectorKey } from "@/lib/mcp";
import { CopyField } from "./copy-field";
import {
  addFeed, addManual, deleteEverything, removeAeries, removeCanvas, removeFeed, removeManual,
  saveAeries, saveCanvas, saveGmailQuery,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function ConnectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/");
  const conn = await getConnections();
  const { ok, error } = await searchParams;
  const connectorUrl = `${appUrl()}/api/mcp/${await makeConnectorKey(session, conn)}`;

  return (
    <>
      <Nav user={session.user} />
      <main className="container" style={{ maxWidth: 820 }}>
        <h1>Connections</h1>
        <p className="muted">
          Everything you save here is encrypted and stored only in your browser&apos;s cookie. SchoolHub has no database,
          so nobody else (including the person running this site) can browse your tokens.
        </p>
        {ok && <div className="alert ok" role="status">{ok}</div>}
        {error && <div className="alert error" role="alert">{error}</div>}

        <div className="grid">
          <Section title="Google Classroom & Gmail" on>
            <p className="small">
              Connected through your Google sign-in as <strong>{session.user.email}</strong>. If Classroom shows nothing,
              sign out and sign in with your school Google account. Your school&apos;s Google admin may have to allow SchoolHub.
            </p>
            <details>
              <summary>Change which emails count as &quot;school email&quot;</summary>
              <form action={saveGmailQuery} className="stack" style={{ marginTop: "0.6rem" }}>
                <label>
                  Gmail search (same syntax as the Gmail search box)
                  <input name="query" defaultValue={conn.gmailQuery ?? ""} placeholder={DEFAULT_GMAIL_QUERY} />
                </label>
                <p className="small muted" style={{ margin: 0 }}>
                  Tip: add your school&apos;s domain, e.g. <code>from:myschool.org</code>. Leave empty for the default.
                </p>
                <div><button className="btn" type="submit">Save filter</button></div>
              </form>
            </details>
          </Section>

          <Section title="Canvas" on={!!conn.canvas}>
            {conn.canvas ? (
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span>Connected to <strong>{conn.canvas.baseUrl}</strong></span>
                <form action={removeCanvas}><button className="btn danger small">Disconnect</button></form>
              </div>
            ) : (
              <>
                <ol className="small">
                  <li>Log in to Canvas in another tab.</li>
                  <li>Go to <strong>Account → Settings</strong>, scroll to <strong>Approved Integrations</strong>, click <strong>+ New Access Token</strong>.</li>
                  <li>Name it &quot;SchoolHub&quot;, generate it, and paste it below.</li>
                </ol>
                <form action={saveCanvas} className="stack">
                  <div className="row">
                    <label>Canvas address<input name="baseUrl" placeholder="myschool.instructure.com" required /></label>
                    <label>Access token<input name="token" type="password" autoComplete="off" required /></label>
                  </div>
                  <div><button className="btn primary" type="submit">Connect Canvas</button></div>
                </form>
              </>
            )}
          </Section>

          <Section title="Aeries" on={!!conn.aeries}>
            {conn.aeries ? (
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span>
                  Connected to <strong>{conn.aeries.baseUrl}</strong> (school {conn.aeries.schoolCode}, student {conn.aeries.studentId})
                </span>
                <form action={removeAeries}><button className="btn danger small">Disconnect</button></form>
              </div>
            ) : (
              <>
                <p className="small">
                  Aeries only opens its grade API to apps your <strong>school district</strong> approves. Ask your district&apos;s
                  Aeries administrator for an API certificate for SchoolHub. If they won&apos;t issue one, add your Aeries grades
                  under <strong>Other classes</strong> below, or use your school&apos;s calendar feed.
                </p>
                <form action={saveAeries} className="stack">
                  <div className="row">
                    <label>District Aeries URL<input name="baseUrl" placeholder="https://district.aeries.net/admin" required /></label>
                    <label>API certificate<input name="cert" type="password" autoComplete="off" required /></label>
                  </div>
                  <div className="row">
                    <label>School code<input name="schoolCode" placeholder="994" required /></label>
                    <label>Student ID<input name="studentId" required /></label>
                  </div>
                  <div><button className="btn primary" type="submit">Save Aeries</button></div>
                </form>
              </>
            )}
          </Section>

          <Section title="Calendar feeds (Schoology, Blackboard, Moodle, Canvas, PowerSchool…)" on={!!conn.icalFeeds?.length}>
            <p className="small">
              Most school systems can export your assignments as a calendar link (it ends in <code>.ics</code> or starts with{" "}
              <code>webcal://</code>). Look for &quot;Calendar feed&quot;, &quot;iCal&quot; or &quot;Subscribe&quot; in your school system&apos;s calendar page.
            </p>
            {conn.icalFeeds?.length ? (
              <ul className="list">
                {conn.icalFeeds.map((f, i) => (
                  <li key={i}>
                    <span><strong>{f.name}</strong> <span className="small muted">{new URL(f.url).hostname}</span></span>
                    <form action={removeFeed}>
                      <input type="hidden" name="index" value={i} />
                      <button className="btn danger small">Remove</button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}
            <form action={addFeed} className="row">
              <label>Name<input name="name" placeholder="Schoology" /></label>
              <label style={{ flex: "3 1 260px" }}>Feed URL<input name="url" placeholder="https://… or webcal://…" required /></label>
              <button className="btn primary" type="submit">Add feed</button>
            </form>
          </Section>

          <Section title="Other classes (enter grades by hand)" on={!!conn.manual?.length}>
            {conn.manual?.length ? (
              <ul className="list">
                {conn.manual.map((m, i) => (
                  <li key={i}>
                    <span>
                      <strong>{m.course}</strong>{" "}
                      <span className="muted small">
                        {[m.letter, m.percent !== undefined ? `${m.percent}%` : null, m.teacher].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <form action={removeManual}>
                      <input type="hidden" name="index" value={i} />
                      <button className="btn danger small">Remove</button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}
            <form action={addManual} className="row">
              <label style={{ flex: "2 1 200px" }}>Class<input name="course" placeholder="AP Biology" required /></label>
              <label>Percent<input name="percent" inputMode="decimal" placeholder="92.5" /></label>
              <label>Letter<input name="letter" placeholder="A-" /></label>
              <label>Teacher<input name="teacher" placeholder="Ms. Lee" /></label>
              <button className="btn primary" type="submit">Add class</button>
            </form>
          </Section>

          <section className="card">
            <h2><span className="status-dot" aria-hidden="true" />Use SchoolHub in Claude (connector)</h2>
            <p className="small">
              Add this link to Claude as a custom connector and Claude can answer questions like &quot;what&apos;s missing?&quot; or
              &quot;what&apos;s my grade in Chemistry?&quot; using everything connected above. It also lets the SchoolHub page in Claude sync live.
            </p>
            <CopyField value={connectorUrl} label="Your private connector link" />
            <ol className="small">
              <li>In Claude, open <strong>Settings → Connectors → Add custom connector</strong>.</li>
              <li>Name it <strong>SchoolHub</strong> (exactly) and paste the link as the URL. Leave the OAuth fields empty.</li>
              <li>Add Canvas, Aeries or feeds above first: the link includes whatever is connected when you copy it. Copy a new one after changes.</li>
            </ol>
            <p className="small" style={{ color: "var(--red)" }}>
              Treat this link like a password: anyone who has it can read your grades and school emails. To cancel every link,
              use &quot;Delete everything &amp; revoke access&quot; below.
            </p>
          </section>

          <section className="card">
            <h2>Delete my data</h2>
            <p className="small">Removes every saved connection, signs you out, and revokes SchoolHub&apos;s access to your Google account.</p>
            <form action={deleteEverything}><button className="btn danger" type="submit">Delete everything &amp; revoke access</button></form>
          </section>
        </div>
      </main>
    </>
  );
}

function Section({ title, on, children }: { title: string; on: boolean; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2><span className={`status-dot ${on ? "" : "off"}`} aria-hidden="true" />{title}</h2>
      {children}
    </section>
  );
}

# SchoolHub

One dashboard for all your schoolwork. Sign in with Google and see:

- **Grades** from Canvas, Aeries, and Google Classroom (plus any class you type in yourself)
- **Assignments**: missing work first, then what's due soonest, across every class
- **School email** pulled out of your Gmail (teachers, Canvas, Classroom, anything about grades or homework)
- **Anything else** through calendar feeds (Schoology, Blackboard, Moodle, PowerSchool, Canvas, etc. all export `.ics` links)

Anyone with a Google account can sign in and use it. It's read-only: it never submits, posts or sends anything.

## How data is stored

There is no database. Each person's Google tokens and connection details (Canvas token, Aeries details, feed links) are
**encrypted** (AES-256-GCM) into an httpOnly cookie in their own browser. School data is fetched live on each dashboard
load and isn't saved on the server. **Connections → Delete everything** clears it all and revokes Google access.

## Setup

### 1. Google Cloud (sign-in, Classroom, Gmail)

1. Go to <https://console.cloud.google.com/>, create a project.
2. **APIs & Services → Library**: enable **Google Classroom API** and **Gmail API**.
3. **APIs & Services → OAuth consent screen**: choose *External*. Add the scopes:
   `openid`, `email`, `profile`, `classroom.courses.readonly`, `classroom.coursework.me.readonly`, `gmail.readonly`.
   While the app is in *Testing*, add yourself (and up to 100 friends) as **test users**.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID** → *Web application*.
   Add the authorized redirect URI `http://localhost:3000/api/auth/callback`
   (and `https://YOUR-DOMAIN/api/auth/callback` once deployed).
5. Copy the client ID and secret.

### 2. Run it

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev                  # http://localhost:3000
```

### 3. Deploy (so others can use it)

Any Node host works (Vercel is the simplest): import the repo, set the four environment variables
(`APP_URL` = your public URL), and add the production redirect URI in Google Cloud.

## Connecting each system

| System | How it connects | Notes |
|---|---|---|
| Google Classroom | Your Google sign-in | School Google accounts may need the school's admin to allow the app. Classroom has no overall grade, so SchoolHub estimates one from graded work (unweighted) and labels it "estimated". |
| Gmail | Your Google sign-in | The "school email" filter is a Gmail search you can change on the Connections page. |
| Canvas | Personal access token (Account → Settings → New Access Token) | Some schools turn off student tokens. Grades are Canvas's own current score. |
| Aeries | District-issued API certificate | Aeries only allows apps a **district** approves; students usually can't get a certificate on their own. Without one, use manual entry or a calendar feed. |
| Everything else | Calendar feed (`.ics` / `webcal://`) or manual grade entry | Feeds give due dates but not whether you turned something in. |

## SchoolHub connector for Claude

SchoolHub is also a remote MCP server, so Claude can read your schoolwork directly.

1. Sign in to SchoolHub, connect your systems, then open **Connections → Use SchoolHub in Claude** and copy your private link
   (`https://YOUR-DOMAIN/api/mcp/<encrypted key>`).
2. In Claude: **Settings → Connectors → Add custom connector**, name it **SchoolHub**, paste the link, leave OAuth empty.
3. Ask Claude things like "what am I missing?" or "what's my Chemistry grade?". The SchoolHub page in Claude
   (`artifact/index.html`) gets a working **Sync from SchoolHub** button.

Tools (all read-only): `get_school_overview`, `list_grades`, `list_assignments` (filter by status/class), `list_school_emails`.

The link holds your encrypted Google sign-in and connections, so anyone with it can read your school data: keep it private.
It's a snapshot: copy a new link after connecting more systems. "Delete everything & revoke access" revokes the Google token,
which stops Classroom and Gmail through every old link (Canvas/Aeries tokens in an old link keep working until you delete
them in Canvas or your district revokes the certificate).

## Before opening it to the public

- **Gmail `gmail.readonly` is a "restricted" Google scope.** In Testing mode it works for up to 100 test users.
  To let anyone sign in you must publish the app and pass Google's verification, which for restricted scopes includes
  a third-party security assessment. If you don't need email, remove the Gmail scope from `src/lib/google-auth.ts`
  to make verification much simpler. Classroom scopes are "sensitive" and need a lighter verification.
- Users under 13 are covered by COPPA; school data may be covered by FERPA and state student-privacy laws. Get advice
  before marketing it to schools or kids.
- A privacy page is at `/privacy` (Google requires one for verification).

## Development

```bash
npm test          # unit tests for grade math and each integration's data mapping
npm run typecheck
npm run build
```

Code map: `src/lib/providers/*` (one file per school system), `src/lib/dashboard.ts` (merges them),
`src/lib/session.ts` + `src/lib/crypto.ts` (encrypted cookies), `src/lib/google-auth.ts` (Google OAuth),
`src/app/*` (pages and API routes).

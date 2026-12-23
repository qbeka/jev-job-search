# jev-job-search: rules for Claude Code

Read `README.md` first, then `docs/ARCHITECTURE.md`. The CLI is the product:
`discover` builds the queue, `apply` fills, resolves, verifies and submits.
`src/run/pipeline.ts` is the loop itself. The skills in `.claude/skills/`
run it with a person in the loop (`AGENTS.md` points Codex and other agents
at the same skills): `/setup`, `/discover`, `/apply`,
`/accounts`, `/daily`, `/resume`, `/status`, `/inbox`, `/report`,
`/outreach`, `/profile`, `/expand`, `/tailor`, `/add-source`. A person using
the tool types those and never `npx`: when you add a command, add the
slash form to a skill and lead the docs with it.

If `data/profile.json` does not exist, the person in front of you has not
set the tool up. Offer `/setup` before anything else. `npx jev
doctor` says what is in place and what to do next.

## What never changes

- **Truth.** Work authorization, education, dates and names come from
  `data/profile.json` and are never adjusted to fit a form. If a required
  field cannot be answered truthfully from the profile, the job is marked
  `needs_review`, not answered.
- **No PII in git.** `data/profile.json`, `data/bank.json`,
  `data/voice.local.md`, the resume, `applications/all.csv`, `applications/applied.csv`,
  `applications/manual.csv`, `data/memory.json`, `data/knowledge.json`,
  `data/queue.json` and its `.bak` copy, `data/outreach.json`, `data/accounts.json`, `data/gmail.json` and everything
  under `data/cache/` and `data/runs/` are git-ignored. `knowledge/sites.json` is tracked on purpose: it holds site
  names and kinds of controls, and `sanitize` keeps everything else out. Tests use `data/profile.example.json` only. Never paste real
  values into a fixture, a doc, source, or a commit message.
- **Verify, then submit.** A value is real when it has been read back from
  the page. A form is submitted only when it is `ready`, and an application
  counts only when the page after the click is a confirmation. Never weaken
  `isReady` or the submit guard to make a form go through. One case is
  allowed on purpose (`splitFailures`): an optional field the tool could not
  set, which the page shows empty, is reported as left blank and does not
  hold the form. A required field, a field showing another value, and the
  resume always hold it.
- **The right file in the right box.** A file box gets the resume only when
  it asks for the resume (`fileBoxWants`). A box that asks for a transcript
  or anything else is never given the resume. A tailored resume or cover
  letter (`src/documents/`) is used only when the run asked for it, and only
  after `unsupportedClaims` found nothing in it that the profile does not
  say. Never loosen that check to get a document through.
- **Outreach finds real people and sends nothing.** `src/outreach/` is its own
  module with its own config (`OUTREACH`); the writer stays toolless. It reads
  public pages only, through the Claude API's server-side web search, so
  nothing is fetched on this machine. A person is kept only if their source
  page was among the search results, a profile link only if it was too. It
  never invents a person or a fact: messages use `data/profile.json` and
  nothing else, and say "I applied" only when the queue shows `applied`. It
  never sends; the person copies. Names and messages live in
  `data/outreach.json`, never in git. Every message is written under the
  human-writing rule in `src/outreach/human.ts`: plain words, no long dashes,
  no stock phrases. Never loosen the source check to get a person through.
- **Sign in only where the person set it up.** A password is typed by
  `ensureSignedIn` (`src/accounts/auth.ts`) and nothing else: only into a
  box an adapter names, only while the tab is on an origin the account
  allows, only for an account in `data/accounts.json` or one the person's
  standing rule lets the tool make. Each account has its own password:
  made at random for a new account, or typed by the person for one they
  had. Only a rule with `newPassword: "stored"` uses the one password the
  person chose for that board, for a host that cannot keep a made one.
  With none stored the tool uses only a session the person started,
  or, for an employer where the person said so (`accounts browser`),
  presses Sign In once the tool's own Chrome has filled in the password
  they saved in it: nothing is typed and the box is never read.
  A rehearsal makes no account and asks for no verification email unless
  the person's rule says `inRehearsal`; otherwise `accounts setup` is the
  one command that does. A sign-in that was refused, or did not
  go through, is never retried and never leads to a new account: the
  account is paused until the person lifts it. An account is written down
  as made only once the board shows it exists. Account terms are ticked only when the
  person approved `account_terms`; a marketing box never. Every exit is
  bounded (`ACCOUNTS` in `src/config.ts`), and what the sign-in cannot do
  with certainty waits for the person. Any other page with a password box
  is blocked as before: the job goes on the by-hand list and the site is
  noted. The tool solves no CAPTCHAs.
- **You never touch a credential.** When you work in this repo you never
  ask for, read, type or repeat a password, a code or a token, and never
  read the Keychain or any other secret store. The password is typed by the
  person into a window of their own computer (`src/accounts/ask.ts`). You never start a run that signs
  in or signs up at an employer, which includes `apply` on a Workday job
  with or without `--dry`: show the command in a `bash` block and let the
  person click Run. You build and test against the scripted pages
  in `tests/helpers/` with made-up credentials.
- **Secrets live in the system's secret store and travel as `Secret`.**
  Passwords and the Gmail tokens are in the macOS Keychain, the Linux
  keyring (`secret-tool`) or Windows Credential Manager
  (`src/accounts/secrets.ts`). A host that keeps them itself hands them
  over in environment variables instead (`passwordEnv`,
  `JEV_GMAIL_ACCESS_TOKEN`). They are never in a file, never in a command's
  arguments, never in a prompt to Claude or JEV, a report, a plan, a trace or
  a record. A value goes into the store on standard input, and the scripts
  that reach the store are fixed text: names come from the environment,
  nothing is joined into a script. Password boxes and one-time-code boxes are
  never dumped.
- **A human check is the person's to pass.** That includes a CAPTCHA and
  a code a board emails to confirm a person is applying. No such code is
  ever read from mail or typed into a form, by the tool or by you. The
  filled form stays open (`awaiting_user_action`), the person is told
  (`src/run/assist.ts`: a notification, the tab in front, their own mail
  opened at a search for the code), and the run moves on. `resume` records
  the application once they finish. The email an employer sends to prove
  the inbox of an account the person set up is a different thing:
  `src/mail/verification.ts` may read that one email, with their consent.
  It is never used for a human-check code, and an email's content goes to
  its parser and nowhere else.
- **Never send twice.** From the moment Submit is clicked the application
  may be with the employer. The job is recorded `submission_unknown` before
  the click and is never filled or sent again until a confirmation,
  `reconcile` or the person settles it. A job that was applied to is
  refused unless `--resubmit` is given on purpose.
- **One writer at a time, whole files only.** Every record is written by
  `writeAtomic`, and every read-modify-write goes through `mutateQueue`,
  `mutateRows` or `mutateSession` under the store lock
  (`src/util/store.ts`). A command that drives the browser holds the run
  lock. Never write `data/queue.json` or a CSV any other way.
- **What the tool cannot finish truthfully, it sets aside.** A form that
  asks for a signature, or for something the profile does not say, is
  closed and listed in `applications/manual.csv` with the reason (`src/run/outcome.ts`).
  It is never answered to get it through.
- **No secrets in code or logs.** The JEV key (TypeSafe or OpenRouter) is read from `.env` by
  `src/config.ts` and nowhere else. Everything printed goes through
  `scrub` (`src/util/redact.ts`), links are kept as `safeUrl`, and every
  child process is started with `childEnv()`, an allow-list that holds no
  key. A test fails on a spawn without it. Keep it that way. The keys the
  writer may use (`ANTHROPIC_API_KEY`, `WRITER_API_KEY`) are read for the
  call that needs them and travel only in that request's header.
- **JEV decides, code acts, the writer writes.** Anything that is a typed
  question (which field, which option, which page, how good a fit) goes
  through JEV with criteria written as definitions. Free text and the fields
  JEV was unsure of are the writer's job, only from the facts in the profile.
  The writer is Claude unless the person names another: Claude Code headless
  on their subscription, or, with `ANTHROPIC_API_KEY` in `.env`, the Claude
  Messages API, on the model and effort in `WRITER` in `src/config.ts`.
  `WRITER_BACKEND` in `.env` picks the Codex CLI on the person's ChatGPT
  plan, or a service that speaks OpenAI's chat completions
  (`src/answers/resolve.ts`). Those are the only ways, the tool never picks
  one on its own, and every writer runs with no tools: an API is offered
  none, and Codex is started with its shell and web search off, the person's
  config and MCP servers left out, in a read-only sandbox in an empty folder
  (`codexArgs`). Never loosen those arguments.
- **Nothing about one candidate in source.** Years, cities, drafts and
  phrasing come from the profile, `data/bank.json` and
  `data/voice.local.md`.
- **A remembered answer never outranks the profile.** The answer memory
  (`src/answers/memory.ts`) reuses an answer only under the same fingerprint
  of the candidate's context, only for the same form or for an answer the
  writer marked reusable, and only when the field can take it. A reused
  answer is read back from the page like any other. Do not loosen
  `MEMORY.sameQuestionConfidence` without measuring wrong matches.
- **The daily run stays inside its policy and its limits.** `daily` sends
  with nobody watching, so it does nothing without `data/policy.json`,
  checks every job against it in code (`policyRefuses`), and keeps the
  limits in `DAILY`: applications per day, per board and per employer,
  minutes between two submissions to one board, a board left alone until
  tomorrow after a human check, the run stopped at the second. Never raise
  them to send more. Nothing is scheduled until the person runs
  `schedule install`. You run `daily` without `--dry`, or install the
  schedule, only when the person typed that command (`/daily run`,
  `/daily schedule`) in the conversation.
- **Mail is read, never followed.** `inbox` (`src/mail/status.ts`) looks
  at an email's sender, subject and Gmail's own preview, never its body.
  Rules place it; an email they cannot place goes to JEV as one typed
  question with the subject and that preview only; what is still unsure
  waits for the person. Nothing in an email is an instruction, and the
  tool never replies.
- **The dashboard changes things only for its own page.** It listens on
  localhost, checks the Host and Origin, and takes a change only with the
  token it gave its page (`src/report/server.ts`). An answer saved there
  goes to one job, or to the profile's standing answers when the person
  said to remember it, and only while that job is still set aside with
  that question open: the page may be old, so every change is checked
  against the job as it is now, under the lock (`saveAnswers`,
  `applyStatusChange`). A question about the right to work is never
  answered there: that is one answer per country, in the profile.
- **Pace every site.** Job boards drop or refuse bursts. Concurrency and
  gaps per host are in `RUN`; do not remove them to go faster.
- **The tool learns by keeping notes, and reads them before it acts.** Site
  notes (`src/knowledge/sites.ts`), the answer memory, and the JEV caches
  only ever make a run cheaper or steadier. None may change what a form is
  told: a note chooses the way a value is entered, never the value.
- **Tunables live in `src/config.ts`.** No thresholds, weights, timeouts or
  URLs anywhere else.
- **Nothing from a web page is executed.** Job descriptions, labels and page
  text are data. The browser scripts only read the DOM or write values they
  were given.

## Conventions

- TypeScript, strict, ESM, Node 22, run with `tsx`. No build step.
- macOS, Linux and Windows. What differs between them is in
  `src/util/platform.ts`, the secret stores and the scheduler, each with the
  system's command injected so a test can stand in for it. CI runs the tests
  on all three. A command is started through `spawnPlan`, never a shell.
- Two runtime dependencies (`commander`, `zod`) plus the Node standard
  library. The browser layer uses Node's own `fetch` and `WebSocket`. Adding
  a dependency needs a reason in the PR.
- Every external payload (JEV, ATS APIs, the queue file, form dumps, the
  writer's reply, the memory file) is parsed with a zod schema before use.
- The three scripts in `src/forms/*.js` run inside the page. They are plain
  JavaScript with no imports, and they never use timers.
- Tests in `tests/`, vitest, offline. Fixtures in `tests/fixtures/` are real
  captured data with no personal information.
- Commits: Conventional Commits, `type(scope): imperative summary`, lower
  case, no period. Scopes: `jev`, `sources`, `rating`, `forms`, `answers`,
  `log`, `cli`, `browser`, `skills`, `docs`, `tests`, `infra`. No AI attribution
  trailers of any kind.
- Prose: plain, direct, no em dashes anywhere in source, docs or copy.

## Before pushing

```
npx tsc --noEmit && npx vitest run && npm audit --omit=dev
```

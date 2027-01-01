# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html) and Conventional
Commits.

Releases are vetted checkpoints of `main`. If you run your own copy, update
to a tagged release rather than to raw `main`; each release's notes say what
changed for a person using the tool and what changed for a contributor.

## [Unreleased]

### Added
- `JEV_NEW_PER_SEARCH` sets how many new matches one search adds (25 unless set).
- 13 more company boards with early-career postings, found through the public
  job lists of Landed (#59).
- Workable's public job listing is searched for people who may work in India,
  one page at a time, and jobs on Workable are no
  longer skipped: their forms fill once the cookie banner over them is answered.
- Test automation, DevOps and data engineering jobs that a rating called not
  quite software are kept as the closest matches, below the bar, for a search
  that found few.
- The search summary says why postings that were rated did not make it, apart
  from the ones turned down unread (`ratedReasons`).
- 367 more company boards with early-career postings outside the United States
  and Canada or remote from anywhere, most of them in Europe, India and Singapore.
- A search leaves at least 15 jobs waiting when it can. When fewer clear the
  bar, the matches it had left for later join them, then the closest ones,
  marked as below your usual bar, with at most 6 from one employer.
- A posting the company still shows on its own board counts for up to 60 days,
  since a board takes a posting down once it is filled. Fresh ones still rank first.
- An answer you give for one job is the answer on its form. It goes in above the
  answer memory, JEV's choice and the writer, is read back word for word, and
  leaves the rest of the form as it was. One the form cannot take, or that
  goes against your profile, holds the form and says why.
- Searches for people who may work in neither the United States nor Canada look
  harder in their own countries: each country's own listing is read, 100 more
  boards with engineering roles in India are polled, a plain title ("Software
  Engineer") counts as early-career when the posting asks for 2 years or fewer, and
  a posting still open on the company's own board counts for up to 90 days. Such a
  search rates at most 200 new postings; the rest wait for the next one.
- One search adds at most its 25 best new matches, and 3 from one employer. The
  rest wait and are weighed again next time, at no cost.
- A form's open questions are saved with their options (`asks` in the report), a
  group of boxes as one question. Your own answer to a right-to-work question
  counts when the posting's country can't be told.
- Jake's resume, the one-page layout most software applicants use, ships as
  a second template: `templates --use jake`. A note such as "lead with projects"
  also moves that part to the top.
- `make-resume` makes a one-page resume from your profile, for no job in
  particular. Say how you want it with `--notes`, or once and for all in
  `data/resume.local.md`, which tailored resumes follow too. Every claim is
  still checked against the profile.
- `add --by-hand` takes a job on a board that wants an account you have not
  set up here. You sign in yourself, and `carry-on` fills the form from its
  first page.
- `add <links...>` puts jobs you found yourself at the top of the queue.
  It and `apply <link>` now read a posting on any public careers site, not
  only Greenhouse, Lever, Ashby and Workday. A LinkedIn or Indeed link is
  turned down with what to paste instead.
- `carry-on <id>` takes back a form you worked on in the tool's window. All
  you did stays, what is still open is filled, and with `--submit` it is
  sent. If it needs you again, the form stays open.

### Fixed
- A phone box that already holds a dial code ("+1", as on ADP forms) gets the full
  international number. It dropped the local one and the form was refused.
- A posting's place in the ranking follows the country it names. "Pune, IN" is no
  longer a US role, nor "Los Angeles, CA (On-site)" a Canadian one.
- Fewer forms are held over the right to work. "IN - Bangalore, India" is India
  and not Indiana, "PL-Warsaw-Lixa C" is Poland, a visa named as an example no
  longer moves a job to the United States, and four more wordings are read.
- Right-to-work questions hold in more places where a yes or a no could be false:
  short headings other than the plain ones ("Sponsorship not required", "Sponsor
  name"), a "CA" that may be Canada, a city the posting puts in another country, a
  profile with no citizenship, a permit that runs out in any country, a hint that
  turns yes and no around, lists of countries to be or not be a citizen of, "None"
  for a visa the person needs, and questions in languages the tool does not read. Numbered options ("1 - Yes"), "Would we need
  to sponsor you?" and lists that end in "Other" or "Neither" are now answered when
  the profile settles them.
- Questions about the right to work are read in code (`src/forms/workRights.ts`)
  and answered from the profile before a model is asked. The country comes from
  the question, else the posting's places (states, provinces, cities and codes
  told apart: Vienna, VA is not Austria), else the form's other questions. With
  several countries it is answered only when the answer is the same in each.
  Otherwise the form waits with one short question that names them.
- Wrong answers that could get through before are closed: "authorized without
  current or future sponsorship" for someone who needs it later, "can you work
  without sponsorship", a posting in both Canada and the United States read as
  Canadian, and a profile listing "US" counted as allowed in Australia.
- A question or an option with a word in it that the reader does not know
  ("beyond 2028", "work authorization issues", "until 2027") waits for the
  person: no part of a sentence is passed over. What stands in brackets or in
  the hint counts too.
- An optional question the profile does not settle is left blank and no longer
  holds the form. So is an optional month when only the year is known.
- `add` reads more kinds of links. A short link (`grnh.se` and others) is
  followed to the real posting, a European Lever link is read from Lever's own
  API, and a Greenhouse job linked on a company's own site gets its title,
  employer, place and form from the company's Greenhouse board.
- A Greenhouse posting with no publishing date was left out of its board and read
  from its page without its employer. It is now read like the others.
- Teamtailor, Recruitee and Breezy forms are opened on their own page. Before,
  a Recruitee form could count as ready with only the resume in it.
- A posting that was taken down and sent to the board's list of jobs is reported
  as closed. Before, the tool could open the form of another job on that list.
- A robot check is no longer read as a job. When one, or a data notice (Jobvite),
  stands before the form, the reason says so.
- A question marked "* Required" counts as required, yes and no boxes carry their
  question (JazzHR), and questions that share a fieldset keep their own words
  (Pinpoint).
- Dropdowns built with React 16 are read and set. A degree's "Start date year" gets
  the start year from your profile, and "eligible to work in the United States or
  Canada" is answered as a question about either.
- A web request that stalled for good could end a whole search without a word. It
  now times out like any other.
- "Senior Software Engineer I" and "Principal Software Engineer 1" are no longer
  taken for entry-level roles, nor are support, talent and business development
  roles for software ones. A job placed only as "Remote" is dropped when its title
  or its own words place it in a country you can't work in.
- A town the tool can't place abroad no longer ranks as if it were in your country.

- Questions about the right to work in countries outside North America are answered from the profile instead of being held. "Do you need us to sponsor you?" is no longer read as a question about the United States.
- A cookie banner is declined before filling starts, also in a tab that is in the background. Before, it was only declined at Submit, so dropdowns under it could not be opened.
 The stock resume template now prints its "Projects" heading.
- A dropdown whose rows shift as they are pressed can take the click on the
  row beside the wanted one. The pick is checked against the list's other
  options and made again on the wanted row itself.
- A choice is matched as whole words. On a list that drew "Female" before
  "Male" (Rippling), "male" was found inside "Female", and the check
  afterwards agreed. "Hispanic" no longer matches "Not Hispanic" either.
- "Have you applied to us before?" was always answered No. It is now
  answered from your standing answers ("Which companies have you applied
  to before?"), and a form that requires it waits for you when they do not
  say. The same goes for a choice about whether you use the company's own
  product.
- An agreement box that stays disabled until its text is scrolled to the
  end (Tesla) is now read and reported like any other question. Before, it
  was not seen, and Submit did nothing.
- A posting whose site puts its logo or slogan in a heading keeps the job's
  own name, and its "Location" line is read.
- The way from a posting to its form is found behind more wordings of the
  Apply button, such as "Apply To Position" (Breezy).

## [1.9.0] - 2026-12-20

### Changed
- `education[].startMonth` and `gradMonth` are optional, since many resumes
  give only years. A form that asks for the month is left for the candidate,
  a date asked as one value is given as the year, and a month is never
  assumed.
- `resume --checks-only` picks up only forms that wait for an emailed code
  or a robot check, and lists the rest (a sign-in, for one) for the person
  to run. The skills use it, so an agent never carries on into a sign-in.
- The demographic answers go to JEV only for a form page that asks a
  self-identification question, and never to the resume and cover-letter
  writer.

### Fixed
- A job queued by hand (a link given to `apply`) stays queued through a
  new `discover`. Before, the search rated it again and could drop it.
- A run without `--submit` now checks for a last Next button on every
  page, not only in a rehearsal, so a board that sends on its last Next
  is stopped before it, with the form left open for the person.
- `tailor` reports the cost of this run only, not of the whole day.
- The skills no longer show `--submit` as the default, merge into an
  existing profile instead of replacing it, never offer `accounts
  password --terminal`, and say "the jev folder" where "the repo root"
  was ambiguous.
- A school list that does not have the candidate's school is answered "Other"
  when it offers that choice. Greenhouse lists rarely have colleges outside
  North America, so these forms were held for a person to finish.
- A page that reads as an application form, though no form was found on
  it, is read again once it has had time to draw itself. Script-drawn forms
  on Ashby and Greenhouse ended as "no form found" about 25 times a week.
- Jobvite postings are keyed by their own id, and their `nl` and `fr` display
  flags are dropped, so one posting linked two ways is queued once. A queue
  that already held it twice keeps one entry, a sent one first.
- A form still open after Submit with no error on the page says the site may
  run a hidden robot check and that the person should send it from the job
  link. Nothing tries to pass the check.
- Slow Windows test runners get a longer test timeout, so CI stops failing
  on file-writing tests that pass in under a second elsewhere.

## [1.8.0] - 2026-12-03

### Added
- `/outreach <job id>` (`npx jev outreach`): finds up to 3 people worth
  contacting about a queued job from public pages (X, blogs, talks, GitHub,
  news, LinkedIn posts) and writes a short message to copy for each, with a
  LinkedIn note and a screenshot suggestion. It uses the Claude API's
  server-side web search, needs `ANTHROPIC_API_KEY` in `.env`, keeps a person
  only if a search result shows them at the company, and never sends. Every
  message is written under a human-writing rule checked in code.
- Candidates anywhere in the world. Discovery reads which country a posting
  is in worldwide (country names and major cities, "Remote - India" as remote
  within India), skips a posting only in countries the candidate cannot work
  in unless it offers sponsorship, and compares places by country, so another
  city in the candidate's country ranks above one abroad. A place that names
  a country ("India") matches any city in it, and Indian cities match their
  other names (Bangalore and Bengaluru, Gurgaon and Gurugram, Delhi NCR and
  Noida). Candidates who may work in the United States or Canada keep the
  rules made for those two countries.
- `preferences.avoidCompanies`: employers to skip before anything is rated.
- `JEV_MAX_RATED` caps the new postings one search rates, most promising first.
- Side by side when a machine has room: `JEV_FILL_CONCURRENCY` and
  `JEV_PER_HOST_CONCURRENCY` fill several forms at once (one per site by
  default, submission gaps unchanged), and `JEV_FETCH_CONCURRENCY` and
  `JEV_RATE_CONCURRENCY` fetch and rate more postings at once. Defaults are
  unchanged.
- JEV through TypeSafe's own API. Put `TYPESAFE_API_KEY` in `.env` instead
  of `OPENROUTER_API_KEY` and every JEV call goes to TypeSafe, on the same
  model (`jev-1.13.0`) at the same price. With both keys, TypeSafe is used;
  `JEV_PROVIDER=openrouter` picks OpenRouter. TypeSafe reports no cost, so
  the spend caps and `npx jev cost` work it out from input tokens at the
  list price. `doctor` names the provider in use.

### Changed
- The areas a candidate picks count for much more (`WANTS.areaWeight` 0.4),
  and a role outside all of them ranks well down.
- Jobs on Workable are skipped until its forms can be filled, and jobs on
  Y Combinator, Work at a Startup and UKG are skipped as needing an account.
- The fit score ranks by what the candidate asked for: role types drop jobs
  of the other kind, named places rank first by any common spelling, then
  remote when the candidate is open to it, then the same country.
- A search that finds nothing above the bar queues the closest jobs anyway,
  marked as below the usual bar, and says why the rest were left out.
- Each company board is cut to early-career titles as it arrives, and each
  posting is rated as soon as its description does. A search's peak memory
  fell from over 500 MB to about 344 MB.
- A search saves `applications/all.csv` in one pass. Saving 4,000 jobs over
  a 4,000-row record took 3.4 seconds and now takes about 20 ms (measured
  on a Mac, 1 December 2026). What the file holds is unchanged.

### Fixed
- "Remote" beside a named place ("Sydney" and "Remote", or "Remote - United
  States" and "HQ - Remote") is remote within that country, not anywhere, so
  a candidate who cannot work there no longer has the form filled and held.
  "Worldwide" and "Anywhere" still mean anywhere.
- A profile without a GitHub or LinkedIn link loads; both are optional, and
  a form that asks for one gets no value rather than an invented link.
- Boxes that share one label (JazzHR's "Address" over street, city,
  province and postal code) are told apart by their placeholders.
- The writer is given the full address, so a required postal code on a
  custom form is filled instead of held.
- Short links on known hosts are followed to the real posting, so its board
  and id are known.
- The CLI can exit after it finishes the last application. A cooldown
  timer starts only when another submission needs to wait.
- A question about the right to work "in the country you currently reside
  in", or in "your country of residence", is now answered for the country
  in the profile's address. Before, it was answered for the posting's
  country, so a true "Yes" from a candidate who lives and may work in the
  United States was held back on a posting listed in Canada and the United
  States, and the required field was left empty. A country the question
  names still wins.

## [1.7.0] - 2026-11-11

### Added
- Linux and Windows. Chrome is found where each system installs it
  (`CHROME_PATH` in `.env` for anywhere else), passwords and tokens are kept
  in the Linux keyring (`secret-tool`) or Windows Credential Manager, the
  password window, notifications and opening links use each system's own
  tools, and `schedule install` registers a systemd user timer or a Task
  Scheduler task. CI runs the tests on Ubuntu, macOS and Windows. Until this
  release the tool ran on macOS only.
- Other writers. `WRITER_BACKEND=codex` in `.env` writes with the Codex CLI on
  your ChatGPT plan, and `WRITER_BACKEND=openai` with any service that speaks
  OpenAI's chat completions (OpenAI, OpenRouter, a model on your own machine),
  on the model in `WRITER_MODEL`. Claude Code stays the default, and every
  writer runs with no tools. `docs/SETUP.md` has the table.
- `AGENTS.md`, so Codex and other coding agents follow the same rules and
  skills as Claude Code. Codex finds the skills under `.agents/skills`.
- `workAuthorization.authorizedWithSponsorshipLater` in the profile: countries
  where you may work now or by your start date but will need sponsorship
  later, such as the United States on F-1 OPT or STEM OPT. Forms for a job
  there are answered Yes to "authorized to work?" and Yes to "will you require
  sponsorship?", and discovery still drops postings there that refuse
  sponsorship. Profiles without it work as before.

### Changed
- The README is shorter and leads with what the tool does, how to start and
  what it will not do. The long sections moved to `docs/COST.md` and
  `docs/CUSTOMIZE.md`, and `docs/PLATFORMS.md` says what is used and what has
  been tested on macOS, Linux and Windows. The project has a mascot: Jev the
  beaver.
- zod is now version 4, which clears the high advisory GHSA-mrhx-c7xc-m3w5 that
  failed the CI audit step on `main`. No change for a person using the tool.
- A run takes at most three roles from one employer, never two in a row, and
  waits eight minutes between two applications to the same employer.
  Submissions to Greenhouse are spaced 90 seconds apart.

### Fixed

- A cover letter no longer brings a tailored resume with it. `--cover` (and the
  profile's `when_asked`) writes cover letters and sends your own resume; only
  `--tailor` swaps in a resume written for the job.
- `apply <link> <link> ...` with one link that cannot be read (a closed posting)
  now names that link and runs the rest. It used to stop before filling
  anything.
- A right-to-work question on a posting that lists a city and "Remote" now gets
  its answer: the city says which country. Such forms were set aside with
  "the posting's country is not clear".

- A form that asks "Will you now or in the future require authorization to
  work in the United States?" is read as a question about sponsorship. It was
  read as "are you authorized", so the true answer was held back and the form
  was set aside.
- A choice among a few statements about you that the tool cannot check
  against the profile ("this role is four days a week in the office, can you
  meet that?", "office, hybrid or remote?") is filled only when JEV is sure.
  When it only leans one way, Claude answers from your facts and standing
  answers. One such question was answered "No" against a standing answer
  that says yes.
- A yes or no about working on site, in an office or in a city you would
  move to always goes to Claude, who reads your standing answer about
  relocating. JEV answered one from where you live now.
- A box labelled "Name (first & last)" gets both names. It got the first
  name alone when its hint asked for the name you go by.

## [1.6.0] - 2026-10-04

### Added
- A Workday application goes through every page to a confirmed
  submission: tried on one employer's six-step form (information,
  experience, two pages of questions, disclosures, review).
- `/accounts browser <employer>`: where you saved an employer's password
  in the tool's own Chrome, the tool presses Sign In once that browser
  has filled the page in. It types nothing and never reads the password,
  and a sign-in the employer refuses is not tried again.
- `inspect <id> --text` prints the words the open page shows: a form's
  own review page, for a last look before it is sent.
- A skills box that takes several items gets each skill searched for and
  picked on its own, and only a skill that is the same skill ("React.js"
  for "React", never "Python IDLE" for "Python").

### Changed
- A date asked for in three boxes gets its month, day and year each in
  its own box. A list of languages gets the first language the profile
  names.
- On a form that keeps a draft (Workday), a box the profile has nothing
  for is emptied when an earlier visit left something in it, and a file
  the draft already holds is not attached again; extra copies are
  removed.
- Workday's questionnaire lists are named by their question, not by
  "One Required".

### Fixed
- A list never takes "the only row on offer": a list that was still
  drawing showed one row, and it was picked. Only a choice that is named
  is taken.
- A page is read once it has come to rest and its own requests are in.
  A page caught between two steps was read half of each, and an empty
  one was called ready.
- A day or a month is the same number with or without its leading zero.
- A heading answered while the box held a choice under it is written
  down as the whole path, so every later check reads the box the same
  way.

## [1.5.0] - 2026-10-04

### Added
- `fieldAlso` in a profile's education entry: other names the same field
  of study goes by. A list that has no "Computing Science" is offered
  "Computer Science" next, instead of the form waiting for a second
  look. A box that takes any text still gets the profile's own word.
- Sixteen company boards with offices in Vancouver and Western Canada
  are polled on every search (Hootsuite, Later, AbCellera, Kabam, Klue,
  Trulioo, Jobber and others), each checked against its public board
  before it was added. The lists often miss their postings.
- `apply` on a job you named waits at an employer's sign-in. When your
  session there has ended and no password is stored, the sign-in page
  comes to the front, you are notified, and the run waits up to five
  minutes for you to sign in yourself. Then it fills the form. Before,
  the job stopped and you had to sign in and start again. A batch and the
  daily run still move on.
- Workday's search-and-pick boxes ("How did you hear about us?", the
  phone's country code) are read as one dropdown each: what is picked is
  the box's value, the list that opens is its options, and a choice that
  opens a list under it is followed there.

### Changed
- A form is not given up at the first trouble. A box that did not take
  its value goes back to Claude with the reason (a list with no such
  choice, a box showing something else), up to three rounds, as long as
  a round changes something. Before, one failed dropdown ended the form
  and the run moved to the next job.
- A page whose Next does not move the form is put right and tried
  again: the boxes the page's own errors name go back to Claude, and a
  page that says nothing has its Next pressed once more. Only after two
  tries is the form left for you.
- The README and `docs/ACCOUNTS.md` say plainly that accounts (Workday)
  and the Google connection are in progress and off by default.
- A box that already shows the value it is meant to hold is left alone.
  A draft a site kept from an earlier visit is no longer written over
  box by box. On Workday, writing the country again redrew the name,
  address and phone sections and emptied them.

### Fixed
- A search that ends while something else is working on the queue drops
  none of that work. `discover` holds no run lock, since it never
  touches the browser, and it never wrote back what it read at its
  start: it merges into the queue as it is at the end, under the store
  lock. One case slipped through: a job added or changed by another
  process during the search (a pasted link, an answer saved in the
  dashboard), which the search itself did not see, was dropped. It is
  kept now, and a regression test plays the whole sequence.
- A dropdown that picked the right option for a short value is taken as
  landed. The phone's country on Greenhouse was given "+1", picked
  "Canada +1", and was then judged not to show "+1", so every such form
  went through a second pass and one more JEV call for nothing. The box
  is now compared with the option that was picked, and so is the check
  before Submit.
- "Do you require work authorization?" is read as a question about
  sponsorship. It was read as "are you authorized", so the true answer
  was refused and the form held.
- A click in a long list waits for the list to stop moving under the
  pointer. On Workday's country list the click landed on the row beside
  the wanted one ("Cameroon" for "Canada"). It was caught and put right
  on a second look, but not before the form had redrawn itself for the
  wrong country.
- Two values with the same digits and different words are no longer the
  same: "Anguilla (+1)" does not pass for "Canada (+1)", nor "June 2026"
  for "May 2026".
- A short value that sits inside many options ("+1") picks none of them
  unless one names the candidate's own country. On Workday the dial code
  is asked for with its country, "Canada (+1)".
- A page that was still drawing itself when it was read is read again
  before it is planned, so no section is missed.
- A choice that opens a list of its own ("Job Board" under "How did you
  hear about us?") is answered as "Job Board > the one". When the answer
  does not say which, the choices on offer go to the writer, and to you
  when the profile cannot settle it.
- An option of a long Workday list is pressed on the option itself, not
  at a point on the screen: the list moved between the press and the
  release, and the row beside the wanted one was taken. What the list
  shows is read back as before.
- A dropdown that a form has put out of sight while it saves is waited
  for instead of being reported as not found.
- A list that only draws the rows in view is gone through to its end
  when the wanted choice is not in sight.
- A page that is in place but out of sight is not read yet. Workday hides
  a page while it saves and while it brings the next one in; the tool
  read the second page of a form in that moment, found nothing and
  stopped.
- "I have a preferred name" is ticked only when the profile gives a name
  other than the first name.
- A remembered answer that a list turned down is not given to that list
  again. The question goes back to the writer with what the list offers.
- A form whose boxes were not on screen when the page was read back is
  never called ready. On a real Workday form the page lay hidden for a
  moment after its lists were read; every box then looked switched off,
  nothing was held, and the rehearsal said READY with two required boxes
  empty. Now the fill waits for the boxes to be back, and a page read
  back with many boxes off holds the form.
- A box that shows another value than the one it was given holds the
  form after the second pass too, not only after the first. A click on a
  long list that was still moving landed three rows low and the report
  did not say so.
- An option is clicked only once it has stopped moving and is what lies
  under the pointer.
- Menus in a page's header (its language, the account) are no longer
  taken for questions of the form. Picking a language there reloaded the
  page in the middle of a fill.
- The sign-in says which controls an unknown page shows, in its steps
  and in the trace.
- A page that loads a second time while its form is being filled no
  longer stops the fill with "Cannot read properties of undefined". The
  runner puts its in-page helpers back and carries on; every value is
  still read back from the page afterwards. Met on the first real Workday
  form.
- A job a search skipped for one reason and now skips for another shows
  the reason that holds today. Before, a Workday job that was rated after
  you set its employer up, and skipped by the rating, still said it needed
  an account.
- `data/queue.json.bak`, the copy kept when the queue is rewritten, is
  git-ignored like the queue itself.

## [1.4.1] - 2026-10-03

Fixes from a review of 1.4.0.

### Fixed
- **An old dashboard page could put a sent application back in the
  queue.** Saving an answer now looks at the job again, under the lock:
  only a job that is still set aside, with that very question open, is put
  back. One that was sent, may have been sent, waits on you or is being
  worked on is refused, and nothing is written. A status set from the page
  is refused the same way when the job has moved on since the page loaded.
- **"We have decided to proceed" was read as a rejection.** The rule now
  needs the words for no ("decided not to", "with other candidates", "not
  selected", and so on), with examples of both kinds in the tests.
- **Replies went by a fixed ranking, not by when they came.** An older
  rejection read late could replace a newer interview, and a rejection
  after an offer could not replace it. Every reply is now kept with its
  time, and where an application stands is the latest one that says
  something; "we received your application" counts only when it is all
  there is.

### Changed
- The dashboard's button is "Save for next run", which is what it does:
  nothing is sent then. "Pause" is "Pause future runs" and removes the
  schedule; a new "Stop it after this application" asks a run that is
  working to stop, as do `/daily stop` and `daily --stop`. `/daily pause`
  is the schedule's off switch.
- The daily budget is said to be what it is, a limit on JEV: Claude runs
  on your subscription or your own key and is not counted. A run reads its
  rules once, when it starts.
- The README says which checks the software performs where it used to say
  "never", and says one thing about how setup ends.

## [1.4.0] - 2026-10-03

Accounts on Workday, a daily run, a dashboard that is the main screen,
replies read from your mail, and a slash command for everything. All of it
is off until you turn it on.

### Added
- **A slash command for every action**, so nobody has to type `npx`:
  `/accounts`, `/daily`, `/resume`, `/status`, `/inbox` and `/report`
  join the rest, and `/accounts` and `/daily` take short subcommands
  (`/accounts signin acme`, `/daily dry`, `/daily schedule 09:00`). The
  terminal form of each is in one table in the README.
- **Accounts, for Workday**, where every employer keeps its own. Three
  ways, from the simplest:
  - `accounts signin <employer>`: the employer's page opens in the tool's
    window, you sign in yourself, and the tool keeps the session.
  - `accounts password <employer>`: a window on your Mac asks for that
    employer's password and keeps it in the Keychain, so the tool can sign
    in when the session ends. A refused password is never tried twice.
  - Experimental: `accounts add workday` lets the tool make an account
    where you have none, with its own random password per employer, and
    says in plain words what that allows before it saves. `accounts setup
    <employer>` is the one command that makes an account. A rehearsal
    never does.
- `accounts off` and `on` switch every sign-in with everything kept;
  `accounts forget <employer or all>` removes the entry, its password and
  its session from this Mac. Neither deletes the account at the employer.
- Experimental: `gmail connect | status | disconnect`, read-only Gmail
  through your own Google client, for the one email an employer sends to
  prove your address. The default needs no setup: you click the link and
  type `/resume`. Never used for a human-check code.
- **The daily run.** `daily` searches, then fills and sends one job at a
  time inside your standing policy (`data/policy.json`) and fixed limits:
  15 a day unless your policy says otherwise and never more than 25, 8 to
  one board, 1 to one employer, 3 to 6 minutes between two applications to
  one board. A board that asks for a human check is left alone until
  tomorrow, and the second one stops the run. It does nothing until the
  policy exists, and ends with one line: "12 submitted. 3 need you. 5
  could not be sent." `daily --dry` rehearses the day.
- `schedule install --at HH:MM | remove | status`: runs `daily` every day
  through macOS's own scheduler. Nothing is scheduled until you install
  it.
- **The dashboard is the main screen**, with four parts. Today: the day in
  one line. Needs you: a question a form asked that your profile could not
  answer, with a box and "Save answer and continue" (for this job, or for
  every form when you tick "Remember"); forms that wait, with "Show the
  form" and "Find the email"; submissions never confirmed; emails the tool
  could not place. Applications: every job, with the reply that came back.
  Automation: the daily run as a switch with a time, the next run, a Pause
  button and your rules as a form.
- `inbox`: replies to your applications, read from your connected Gmail by
  sender, subject and preview, never the body. A reply settles an
  application that was clicked and never confirmed.
- `resume --submit`: after a sign-in you finished yourself, the form is
  filled and sent. `status` lists what waits for you.
- `apply <Workday link>`, and Workday postings read from Workday's own
  posting data for rating.
- `docs/ACCOUNTS.md`, `docs/DAILY.md`, and an accounts line in `doctor`.

### Changed
- `/setup` ends with one application filled and waiting for your yes, not
  with a list of commands.
- The README opens with who the tool is for, what it needs, what it costs
  and one way to start, and no longer says both that it writes cover
  letters and that it will not.
- A Workday job is kept by `discover` once you set an employer up, and
  `apply` takes one job per new employer and no more new accounts than the
  day allows. Without accounts, nothing changes.
- A sign-in the tool cannot finish no longer closes the page: it stays
  open, you get a notification, and the run moves on.
- The dashboard takes a change only with a token it gives its own page,
  and refuses to change a job a run is working on.
- The in-page scripts find a control by Workday's own name for it, never
  read a one-time-code box, and click through the sheet Workday lays over
  its buttons.

### For contributors
- `src/accounts/`: `ensureSignedIn` is the only place a credential is
  typed; an `Adapter` names a board's controls and reads its answers;
  `AuthPage` is the seam the tests script. `src/mail/`: `gmail.ts`,
  `verification.ts`, `status.ts`. `src/run/`: `daily.ts`, `policy.ts`,
  `schedule.ts`, `inbox.ts`. `src/report/needs.ts`.
- Two test files drive real code through headless Chrome on the loopback
  address: the sign-in against a mock board, and the dashboard page
  against made-up records. They are skipped where Chrome is not installed.
- An independent review of the sign-in found nine problems before
  release; all are fixed with tests. The main ones: a refused sign-in is
  never retried, an account is written down only once the board shows it
  exists, and the sender check on a verification email reads the address
  and the mail server's result strictly.
- Not verified against a real account: the wording Workday uses after a
  wrong password, a lockout or a duplicate sign-up; its verification
  emails; and its application pages behind the sign-in. Wording the
  adapter does not know stops the job for the person.

## [1.3.0] - 2026-10-03

### Added
- `resume`: a form that stops at a human check (an emailed code, a robot
  check) stays open and filled. The person gets a notification, their own
  mail opens at a search for the code, and `resume` records the application
  when they finish. The tool still reads and types no such code.
- `reconcile` and the `submission_unknown` status: from the click on, an
  application may be with the employer, so the job is recorded as
  unconfirmed first and is never filled or sent again until settled.
- `apply --resubmit`: a job that was applied to is refused by id or link
  unless this is given.
- `browser reset --yes`: clears the tool's own Chrome when asked.
- New statuses for boards with accounts (`login_required`, `registering`,
  `awaiting_email_verification`, `authenticated`, `awaiting_user_action`).
- The dashboard has a "Waiting for you" tab and an "Unconfirmed" count, and
  answers only its own page.
- A cover letter is checked for what reads as machine-written (stock
  phrases, a dash as punctuation, a semicolon, a sentence that runs on, a
  letter that runs long) and sent back once to be rewritten in the person's
  own register. The list is `DOCUMENTS.machinePhrases`.
- `apply --plain`: the profile's own resume and no cover letter for one
  run, whatever the profile says.

### Changed
- Every record is written whole and every change takes a short lock. A
  search merges into the queue as it is when the search ends, and keeps a
  job that was sent or is waiting even when its posting has left the lists.
  Two browser runs at once are refused.
- Every control is compared with what it was given, choices and checkboxes
  included, after the fill and again right before Submit, with the
  attached file checked too. A short answer must be the whole answer:
  "No" is not "Not applicable".
- An email or phone box that asks for another person (a reference, a
  supervisor, an emergency contact) is never given the applicant's.
- An answer about the right to work must say what the profile says for the
  country the question means, whoever gave it: JEV, the writer or the
  memory. When the country cannot be told, the answer is the person's.
- An agreement is ticked only when it is routine (the application is true,
  a privacy notice) or the person's standing answers allow it.
- A fill that runs out of time is stopped and cannot write over the retry.
- Child processes get an environment with no keys in it, everything printed
  passes a redaction filter, and saved links lose their query strings.
- A page is settled when its labels and options stop changing, not only
  its number of controls.
- A footer "protected by reCAPTCHA" is no longer taken for a robot check.
- A sign-in page is recorded as `login_required`.
- One job at a time by default (`RUN.fillConcurrency` 1): open, fill, send,
  close, next. The pauses between submissions to one site are seconds, not
  most of a minute, since one job at a time is already the pacing. The next
  job's tailored documents are written while the current one is filled.
- The truth gate knows a plural, a thousands separator and a phrase made of
  the profile's own words, so "REST APIs" or "18,000+" no longer refuse a
  draft. A draft it does refuse no longer blocks the job: the profile's own
  resume is sent instead, and the run says so.

### Removed
- Automatic clearing of the browser's cookies after a number of
  applications. It signed the tool out of everything.
- The rule that closed a form at a human check. The form now stays open.

## [1.2.1] - 2026-10-02

### Changed
- A form that stops at a human check (an emailed code, a robot check) is
  closed and listed in `applications/manual.csv` with the reason, and the
  run moves on. The site is no longer rested for the day and no tab is left
  waiting: a run never waits on the person. The `codes` command is gone.

## [1.2.0] - 2026-10-02

### Added
- `/report` and `npx jev report`: a dashboard on your own machine from
  the records, with totals, applications per day and per board, every job
  by status, tabs, a filter, and a status and a note per row that save at
  once. `--static` writes a snapshot page.
- Custom resume and cover letter templates (`npx jev templates --add
  <folder> --name <name>`, `--use <name>`): your own HTML in a small
  placeholder language, checked and test-printed before it is kept. The
  stock pair moved to `src/documents/templates/default/`.
- `/expand`: proposes projects, skills and facts from the public links in
  the profile, each with its source, for the person to confirm.
- `/add-source`: adds a job board or a list as a source, in the shape of the
  shipped ones, with a captured fixture and a live query before it counts.
- `/setup` reads everything in `documents/`: old resumes, a LinkedIn
  export, past applications, as sources for the profile.

## [1.1.0] - 2026-10-02

### Added
- `npx jev <command>`: a `jev` command in place of `npx tsx src/cli.ts`.
- `apply <link>`: a Greenhouse, Lever or Ashby posting link in place of a
  job id is read from the board, rated, queued and filled.
- Tailored documents get a reviewer pass (`DOCUMENTS.review`): a second
  writer call reads the draft as a hiring manager would and tightens it,
  then the truth gate runs on the result. Dates print as "May 2026";
  education shows its span.
- `documents/` at the top of the project holds your resume, your
  transcript and the tailored pairs (`documents/tailored/<Company>_<Role>_<id>/`).
  `data/resume/` and `data/documents/` are gone.
- README rewritten in the structure of MadsLorentzen/ai-job-search: what
  it is, prerequisites, a five-step quick start, other commands, file
  structure, how `/apply` works, customization, costs, tips. The long
  detail moved to `docs/USAGE.md`.

## [1.0.0] - 2026-10-02

The first tagged release: everything built from 1 to 2 October 2026.

### Added
- Fill runner (`src/browser/`): drives its own Chrome window over the
  DevTools protocol with no browser library. A form is dumped, mapped by JEV,
  filled, and every value read back, in 2 to 12 seconds. Forms run side by
  side with pacing per site.
- `apply`, `fill`, `resolve`, `inspect`, `set`, `submit`, `survey` and `close`
  commands. `apply --dry` rehearses without recording or submitting.
- Claude as the fallback writer (`src/answers/resolve.ts`): open questions
  and the fields JEV was unsure of go to a headless Claude Code call pinned
  to Sonnet 5.5 at high effort, with no tools, and come back as JSON.
- Standing answers in the profile (`answers`), read by JEV and by Claude.
- Dropdowns set through the component's own props: react-select on
  Greenhouse, including lazy and paginated lists, and Ashby's search boxes.
  A second JEV look picks among the closest real options when a dropdown
  refuses the first value.
- Readiness and a submit guard: a form is submitted only when every wanted
  value is confirmed on the page and no required field is empty, and the page
  after the click must be a confirmation.
- Per-field save tracking for boards that save as you type (Ashby), with a
  retry when the server refuses a save or an upload.
- `data/bank.json` and `data/voice.local.md`: the candidate's own drafts and
  voice guide, git-ignored, with examples in the repo.
- Sites found behind a login during a run are remembered and skipped by the
  next discover.

- `cost` command and a cost summary at the end of every `apply` run: JEV and
  Claude spend by purpose, per form and per ten forms. Every Claude call is
  logged with its tokens and cost in `data/runs/writer-usage.jsonl`.
- The README is rewritten in plain language, with measured cost and accuracy
  tables. `CONTRIBUTING.md` says how the docs are written.

- `/setup` skill: from a fresh clone to the first rehearsal in one
  conversation. It builds the profile from the resume and a short interview,
  has the user add their own key, finds jobs and rehearses. The questions it
  asks are in `.claude/skills/setup/questions.md`.
- `doctor` command: checks everything a run needs and names the next step.
  `--online` proves the key and the Claude Code sign-in with one tiny call
  each.
- Answer memory (`data/memory.json`, `memory` command, `apply --fresh`): a
  form that was rehearsed is sent with the answers that were read, without
  asking Claude again. An answer the writer marks as true for any company is
  reused on other forms, and JEV decides whether a differently worded
  question is the same one.
- `applications/applied.csv` at the top of the project folder: only the applications
  that were sent, newest first, under plain column names. `log` prints it,
  `log --json` gives the rows as JSON, `log --open` opens it.
- The demographic yes or no questions can be declined in the profile.
- `check` command: reads what a job's tab shows without clicking and records
  the job as applied if it is a confirmation, for forms finished by hand.
- A time limit per form (`RUN.fillTimeoutMs`), so a page that never settles
  is recorded as blocked instead of holding up the run.
- A pause between submissions to the same site (`RUN.submitGapMs`).

- Forms that run over several pages are walked: fill a page, check it, click
  the form's own Next, fill the next page (`nextPage`, up to `RUN.maxPages`).
- Calendar date pickers are clicked through: open, turn to the month, click
  the day, read the box back (`src/browser/calendar.ts`).
- Questions that appear only once another is answered are seen: the page is
  read again after a fill, moved controls keep their answers, and new
  controls are mapped and filled (`followUp`, `comparePages`).
- Before Submit the whole page is read afresh, and any required control that
  shows nothing stops the click.
- A site that asks for an emailed code is left alone for the rest of that
  day. Its jobs stay in the queue.
- A cookie banner that lies over Submit is answered with its most private
  choice (necessary cookies only, or reject). The tool never accepts all.
- The writer runs at low effort instead of high: the same model, fewer
  thinking tokens per call, so a run draws less on a subscription's
  allowance.
- Tailored documents (`src/documents/`, `tailor` command, `apply --tailor
  --cover`, `/tailor` skill): a one-page resume and a cover letter written
  per job from the profile and the posting, every number and name checked
  against the profile in code, rendered to PDF by the runner's own Chrome.
  Off by default. The method follows MadsLorentzen/ai-job-search (MIT).
- The project is now called jev-job-search.
- Your records live in one folder, `applications/`: `applied.csv`,
  `manual.csv`, `takehome.csv` and `all.csv` (was `data/applications.csv`).
  The folder has a README and is git-ignored apart from it and the example.
- Claude can be reached through the Claude API on a key in `.env`
  (`ANTHROPIC_API_KEY`) as well as through Claude Code on a subscription.
  `cost` prices Claude calls only on a key; on a subscription it says so.
- Take-home assignments: a form that asks for one is still sent, and the
  assignment's link and instructions go to `applications/takehome.csv` for the person.
- The runner's cookies, cache and site data are cleared between runs after
  every `RUN.clearBrowsingEvery` applications.
- A required group of checkboxes counts as answered once any box in it is
  ticked, also when each box has a name of its own (Ashby, Notion).
- JazzHR's Submit, drawn as a link, is found.
- A checkbox that acknowledges an agreement, a notice or terms follows the
  person's standing answers. Typing a name to sign, and any NDA, stay the
  person's to do.
- A box that asks for a graduate transcript gets the transcript only when
  the profile holds a graduate degree.
- A "confirm you are not a robot" check after Submit (BambooHR) is left
  for the person like an emailed code: the form stays open, `codes` shows
  it, and the site's other jobs wait for another day.
- Pickers drawn as a button that opens a searchable menu (BambooHR's State
  and Country) and read-only comboboxes (Workable's pickers) are filled.
- A text box that names a date format in its placeholder (MM/DD/YYYY) gets
  the date written that way.
- A typed box or a dropdown must show the value it was given, in whatever
  shape the site writes it. A box that shows something else fails the fill
  and holds the form, where before any non-empty box passed.
- Site notes (`src/knowledge/sites.ts`, `knowledge` command): after every
  form the tool records how the site's controls took their values, whether
  it wants a sign-in, how many pages its form has and what it could not set,
  and starts from those notes next time. `knowledge --share` writes them
  into `knowledge/sites.json` for a pull request.
- `applications/manual.csv` and `log --manual`: the jobs the tool set aside for the
  person, each with the reason and the link.
- JEV's ratings and field mappings are cached under a hash of everything
  that went into them, so an unchanged posting or form is not asked about
  twice.
- `codes`: for forms waiting on a code a board emailed you, shows each form
  in turn while you type the code, then records the application.
- A form whose values did not land is opened and filled a second time
  (`RUN.fillAttempts`). A phone number the page refused is tried again with
  its country code.
- `apply` sends each form as soon as it is ready. Every job moves on its own
  through fill, resolve and submit, and its result is printed and recorded
  when it happens, so a run that is cut short has sent what was done.
- Optional `transcript.path` in the profile, attached only to a file box
  that asks for a transcript.

### Changed
- A site that wants a sign-in is no longer blocked and left open: its tab is
  closed, the job is listed in `applications/manual.csv`, and the site is skipped by later
  searches. The same goes for a form that asks for a signature or for
  something the profile does not say.
- `src/browser/formRunner.ts` and `src/cli.ts` are split into smaller
  modules: `report`, `session`, `dropdowns`, `fill`, `calendar`, `submit`,
  and `src/run/pipeline`, `outcome`, `print`.
- The commands `next`, `map-form`, `page-state` and `answer-context`, left
  from the first version, are removed.
- An optional field the tool could not set, and which the page shows empty,
  is reported as left blank and no longer holds the form.
- A file box is named by the question above it, not by its button. Extra
  file boxes (a transcript, a cover letter) no longer receive the resume.
- A form with a Next button and no Submit is recorded as "runs over several
  pages" after its first page, instead of failing at submit.
- An Apply link that opens a new tab is followed in the same tab.
- Selectors prefer the names a site gives its own controls (`data-testid`),
  which survive a re-render where numbered ids and generated names do not.
- A page that still shows the form after Submit, with no error, is watched a
  little longer before the result is recorded. A slow confirmation was being
  recorded as not sent.
- A board that emails a code to confirm a person is applying is recognised.
  The form is left open for the person and the record says what to do.
- French submit buttons are recognised.
- A candidate who may work in the United States is no longer ruled out by
  postings that refuse sponsorship. The rule now reads the profile.
- The writer runs in an empty folder and on the five-minute cache, and
  returns the sheet notes with its answers. Ten forms cost $0.17 of Claude
  at API prices, down from $0.23.
- The writer costs about half as much: the candidate's context is cached by
  the provider, and the sheet notes for a run are written in one call.
- One posting is one job: ids come from the ATS posting id, so the same job
  linked three ways is no longer queued three times.
- The rating's term and graduation questions are worded from the profile. A
  posting that asks for another graduation date ranks lower instead of being
  judged the same as one that fits.
- Selectors always name exactly one element and avoid ids a UI library
  renumbers on each render.
- Placeholder labels ("Select", "Search") are replaced by the question text
  above the control. Ashby's Yes/No buttons and role-based radio rows are
  read.
- Lists too long to show JEV (countries, schools) are asked as a value and
  matched in code. Probabilities of keys that write the same value add up.
- A required salary box gets `preferences.salaryIfRequired`.
- The CSV dates an application by the local day and keeps one row per
  posting. The "What They Do" and "Why You're a Fit" cells are written when
  an application is sent.
- The project and its skills run Claude Code on Sonnet 5.5 at high effort.

### Fixed
- Several Ashby forms written at once had saves dropped, and a form then
  went to Submit with answers missing. One Ashby job now goes from fill to
  submit before the next starts.
- Ashby's Yes/No rows were found by position, which a new question shifts.
- select2 dropdowns, and radio rows with long labels, were not read.
- A question written as plain text above a group of checkboxes (Rippling)
  was lost, so two "Yes" boxes could not be told apart.
- A required group of radio buttons whose mark sits on the question was
  taken as optional.
- A form too long for one JEV reply is now mapped in smaller pieces.
- A radio button or checkbox is never set from script when its click does
  not take: the fill fails and the form is held.
- Workable forms: Yes/No rows are clicked on their real radio button, a
  required mark before the question is read, and the address parts the site
  fills in itself are left alone.
- The resume box was "not found" on a form reached through a careers page
  (Databricks), and each dropdown there waited three seconds for requests
  the previous page had left unanswered. Filling took 165 seconds; now 5.
- A controls group above the application (a job-alert box) is no longer
  taken for part of it.
- A phone box that throws away a value set by script, or when focus is taken
  from it by script, is typed into and left with the Tab key.
- A location list drawn from a `datalist` is read.
- Typing went nowhere when a click had not yet put the keyboard in the box.
- Work-history dates and the "current role" box are filled from the most
  recent job in the profile instead of being guessed. JEV now sees the work
  history, so "how many internships" is counted, not estimated.
- A field that asks the candidate to type their name to sign an agreement is
  never filled, and Claude never picks an interview or assessment slot. Both
  hold the form for a person.
- A group of checkboxes is one question: a required group is answered once
  any box is ticked.
- A careers page with a search box and a language picker is no longer taken
  for an application form. When a careers page shows no form, the board's own
  form for the same posting is opened.
- Only the form's own saves and uploads are tracked. Analytics and widgets
  from other sites no longer slow a fill down or fail an upload.
- The resume is attached before the fields are filled, so a board that parses
  it cannot overwrite the profile's values.
- Pages with a password box are blocked before anything is typed.
- A place written another way ("Edmonton, AB, Canada") is matched only when
  a region or country of the candidate's is named, never on the city alone.
- A control that vanished is a failure, not "not applicable".
- Jobvite and SmartRecruiters postings, and iCIMS behind a careers page, are
  skipped at discovery instead of failing at the form.

### Added (first version)
- Discover pipeline: SimplifyJobs lists, three community Canadian lists,
  Greenhouse, Lever and Ashby board polling, code filters, JEV fit rating,
  ranked queue, sheet-compatible CSV.
- Forms layer: `dumpFields.js`, `fillFields.js`, JEV form mapping, page
  state classification, direct apply URLs for Greenhouse, Lever and Ashby.
- Answer bank and voice guide for free-text answers.
- Claude Code skills: `/discover`, `/apply`, `/profile`.
- Offline test suite with captured blank-form fixtures.

# SkillBridge

Career and learning app (React, TypeScript, Vite). It opens on a welcome screen (`/welcome`, also at `/`), which leads to My Resume. No backend; data is local JSON (except Trending blogs and the GitHub project check) and progress is kept in localStorage. It includes My Resume (resume analysis and ATS check) and Job Match (job description analysis), both run in the browser, Prove It (challenges and project links that back up a skill), Learning Path (course comparison) and Trending. Trending blogs load live from the dev.to API; the course list in `src/data/trending.json` is edited by hand.

    npm install
    npm run dev
    npm run build
    npm test

- `src/data/`: editable content: skills, roles, courses and challenges
- `src/sections/`: one component per page
- `src/router.ts`: page addresses such as `/careers`. The server must answer any unknown path with `index.html` (`serve -s` in `lab.yml` does). Old `/#careers` links still work
- `src/services/safeStorage.ts`: saves progress in localStorage. When storage is blocked or full the app keeps working and shows a notice
- `tests/`: automated tests (Vitest). `npm run test:watch` reruns them as you edit. `tests/data.test.ts` checks the files in `src/data/`, so run the tests after editing those. No test uses the network; PDFs and the 3D views are not covered.

Skills, courses and roles: edit `src/data/skills.json`, `courses.json` and `roles.json`. Courses in `courses.json` are sample entries: they set the order of the path but are not shown to people. Give one a `url` when the real course exists and it appears in the course lists. `externalCourses.json` lists courses on other platforms; recheck it from time to time. `hours` is the length the platform states (video length on YouTube, the midpoint where a range is given); leave it `null` when none is stated. `platforms.json` holds platform prices, trials and refund terms for the paid comparison; update it together with the "Prices checked on" date in `CourseOptions.tsx`.

In `skills.json`, `aliases` ignore capitals unless `caseSensitive` is set. `exact` terms need the same capitals ("REST"), `listed` terms are everyday words that count only where they read as a technology ("Go"), and `except` lists longer phrases that mean something else ("GitHub Copilot" is not Git). `unknownTerms.ts` finds terms in a job description that are not in the list, and Job Match shows them as left out of the score. `negation.ts` leaves out skills a text rules out ("no Java needed") and, in a resume, ones it only wants to learn.

`src/components/IntroTour.tsx` is the pop-up that shows the way from page to page. It opens by itself on the first visit, and from "How it works" on the welcome screen. Its pages come from `steps` in `nav.tsx`; `JourneyScene.tsx` draws them in 3D.

`src/services/profileService.ts` reads the name and role shown in the header, using rules of thumb. `src/components/SkillMap.tsx` wraps the three.js skill map and hides it when the browser has no WebGL.

Analysis results, including that name and role, stay in localStorage until deleted. `src/data/challenges.json` holds ten questions for each skill id, grouped as `easy` (3), `medium` (4) and `difficult` (3). Each is: question, right answer, two wrong answers, explanation. Getting 80% right across all levels marks the skill as Tested; a single level is practice. The right answer comes first; the app shuffles them. Every skill in `skills.json` needs an entry.

A linked project counts as Linked until `src/services/repoCheck.ts` has checked it. Proven needs a public GitHub repository that is not a fork, holds the person's code in its README or description, has at least 5 commits on 2 days, and uses the skill according to `src/data/evidence.json` (languages, packages, files). This shows they can edit the repository, not who wrote each line. The check runs only when asked and calls the GitHub API without a login, which allows 60 requests an hour per connection (up to 5 a check). Results sit in localStorage, so they are for the person's own use, not for employers to rely on. Skills missing from `evidence.json` can be Linked or Tested, not Proven.

Review on My Resume shows the original PDF, an ATS version, and an editor with automatic fixes. `atsFixes.ts` makes the fixes and must never invent facts, `resumeFormat.ts` works out headings and bullets from plain text, `templateService.ts` puts the edits back into the person's own Word file so its design stays (for a PDF it lists the changes and what to do instead), and `exportService.ts` writes the plain layout as PDF (pdfmake), Word (docx), text and Markdown in the browser.

The resume and job description text is kept in sessionStorage for review and editing and goes when the tab closes.

`/path/<skill id>`, as in `/path/react`, shows only the courses for that skill and the skills closest to it. The "See courses" links on Prove It and My Resume use it.

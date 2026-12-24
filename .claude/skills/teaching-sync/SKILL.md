---
name: teaching-sync
description: Pull teaching updates from ~/teaching into the website and publish them. Use when the user asks to sync/update the teaching pages, refresh lecture notes, update the course schedule, or says the notes/schedule changed. Also the routine to follow for the weekly in-semester update.
---

# Sync the teaching section

The website's teaching pages are downstream of `~/teaching`, which a different agent
maintains. This skill refreshes the website from it. **Never write to `~/teaching`** — read
from it, build into this repo.

## 1. See what moved

```bash
./teaching-src/sync.py
```

It compares every watched source against `teaching-src/sources.lock.json` and prints the
group each change belongs to. "teaching sources unchanged — nothing to do" means stop.

A running course with `topics_as_taught` is the exception (Fall 2026 was one, until it was
archived in December 2026): it publishes each lecture's topic only after that class, so
its schedule goes stale with the calendar, not with the sources. When nothing has moved
the script says so and rebuilds that course anyway — running a sync after a class is what
puts the lecture's title, reading and handwritten scan on the page.

## 2. Rebuild

```bash
./teaching-src/sync.py --apply
```

Mechanical rebuilds, safe to run unattended:

| changed source | what gets rebuilt |
| --- | --- |
| `syllabus/<term>/schedule.csv` | the course YAML under `_data/courses/` — this is the calendar the instructor edits |
| `lectures/typed/**.tex`, `.sty` | the 26 per-lecture PDFs and the combined volume in `files/stat400/notes/`, plus the lecture titles the CSV leaves blank (titles only — Devore section numbers are never published) |
| `lectures/<term>/pdf/Week*-Lec*.pdf` | the handwritten scans under `files/<course>/<term>/handwritten/` — the PDF each schedule row links. **Everything in that directory is published** |

The schedule CSV format is specified in `teaching-src/schedule-format.md`. Until a term has
one in the teaching library, the website uses its own copy in `teaching-src/schedules/`;
edits made there are a stopgap, and the teaching library's file wins as soon as it appears.

## 3. Handle what the script cannot

Anything the script only *reports* needs a human read before it goes live:

- **A syllabus PDF changed or appeared.** Read it (`pdftotext -layout`) for the course
  facts — meeting time, room, sections, discussion day, office hours, TAs — and update
  `teaching-src/courses.json`. Its *dates* are the tentative version and do not win: the
  schedule CSV is the live calendar. If the two disagree, report the difference to the
  user; never edit the CSV in `~/teaching` to match.
- **A new term directory appeared** (e.g. `syllabus/2027-spring/`). That is a new course
  page: add an entry to `teaching-src/courses.json` and a `_teaching/<term>-<course>.md`
  stub, and archive the finished term if that has not been done: `status: past`, drop
  `topics_as_taught`, add `lectures_taught`. If the term is already registered (both Spring
  2027 courses are), its placeholder text goes away by itself on the first `--apply` after
  `schedule.csv` has a homework or an exam in it.
- **A new course** under `~/teaching/courses/`. Same pattern; `_data/courses/*.yml` is the
  contract, `_includes/course-schedule.html` renders whatever it finds.

The schedule of a running term is live: the instructor keeps the CSV in step with the class, and
this page is where the students read it. That is the reason the site exists as far as they
are concerned, so treat a stale schedule as a bug, not a chore. Meeting time, room, section
numbers and discussion times come from Testudo; a fact still marked TBA in `courses.json` is
one to ask the user for.

## 4. Publish

```bash
./teaching-src/sync.py --apply --push
```

Pushing to `master` deploys through GitHub Actions in about a minute. Verify before
reporting done:

```bash
gh run list --repo shixin-zheng/shixin-zheng.github.io --limit 1
curl -s -o /dev/null -w '%{http_code}\n' https://shixin-zheng.github.io/teaching/2027-spring-stat400/
```

## Reporting back

Say what changed at the source, what was rebuilt, and what still needs the user's
judgment. If a lecture's notes changed, name the lecture — the user is mid-revision and
wants to know which one landed.

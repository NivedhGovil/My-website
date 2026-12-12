#!/usr/bin/env python3
"""Keep the Kaggle leaderboard place on the Software page current.

A leaderboard moves under you: other people submit, and a rank that was
true in November is not true in December. So the number on the page is
read from Kaggle once a day rather than typed in once.

Kaggle's API needs credentials, which a static site cannot hold, so this
runs in GitHub Actions with KAGGLE_USERNAME and KAGGLE_KEY as secrets.
Without them it says so and stops, leaving the page as it is: a missing
credential is a reason to do nothing, not a reason to fail the run.

It will not write a number it cannot stand behind. If the download is
not a leaderboard, or the team is not on it, it says exactly what it got
and exits non-zero without touching the page, because a wrong rank on a
portfolio is worse than a stale one.

Run it yourself with:
  KAGGLE_USERNAME=... KAGGLE_KEY=... python3 -I tools/kaggle.py
"""

import base64
import csv
import io
import json
import os
import re
import sys
import urllib.error
import urllib.request
import zipfile

COMPETITION = os.environ.get("KAGGLE_COMPETITION", "home-data-for-ml-course")
TEAM = os.environ.get("KAGGLE_TEAM", "Nivedh Govil")
USER = os.environ.get("KAGGLE_USERNAME", "")
KEY = os.environ.get("KAGGLE_KEY", "")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = os.path.join(ROOT, "software.html")
RECORD = os.path.join(ROOT, "assets", "kaggle.json")

API = "https://www.kaggle.com/api/v1/competitions/%s/leaderboard/download" % COMPETITION

# Kaggle has changed these headings before. Accept the ones it has used.
TEAM_COLUMNS = ("TeamName", "Team Name", "teamName", "team", "TeamId")
SCORE_COLUMNS = ("Score", "score", "PublicScore")


def die(message):
    sys.stderr.write("kaggle: " + message + "\n")
    sys.exit(1)


def skip(message):
    print("kaggle: " + message)
    sys.exit(0)


def fetch():
    request = urllib.request.Request(
        API,
        headers={
            "Authorization": "Basic "
            + base64.b64encode(("%s:%s" % (USER, KEY)).encode()).decode(),
            "User-Agent": "leaderboard-card-script",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return response.read(), response.headers.get("Content-Type", "")
    except urllib.error.HTTPError as err:
        body = err.read()[:300]
        if err.code in (401, 403):
            die(
                "Kaggle refused the credentials (HTTP %s). Check the "
                "KAGGLE_USERNAME and KAGGLE_KEY secrets. %s" % (err.code, body)
            )
        if err.code == 404:
            die(
                "Kaggle has no competition called %r (HTTP 404). Set "
                "KAGGLE_COMPETITION to the right slug. %s" % (COMPETITION, body)
            )
        die("HTTP %s from Kaggle: %s" % (err.code, body))
    except urllib.error.URLError as err:
        die("could not reach Kaggle: %s" % err.reason)


def rows_from(payload, content_type):
    """The endpoint has returned a zipped CSV and a bare CSV at different
    times, so decide from the bytes rather than from the header."""
    if payload[:2] == b"PK":
        with zipfile.ZipFile(io.BytesIO(payload)) as archive:
            names = [n for n in archive.namelist() if n.lower().endswith(".csv")]
            if not names:
                die("the zip held no CSV, only: %s" % ", ".join(archive.namelist()))
            print("  archive: %s -> %s" % (", ".join(archive.namelist()), names[0]))
            text = archive.read(names[0]).decode("utf-8", "replace")
    else:
        head = payload[:200].decode("utf-8", "replace")
        if "," not in head:
            die(
                "what came back is not a CSV or a zip (Content-Type %r, "
                "first bytes %r)" % (content_type, head[:120])
            )
        text = payload.decode("utf-8", "replace")
    return list(csv.DictReader(io.StringIO(text)))


def column(fieldnames, candidates, what):
    for name in candidates:
        if name in fieldnames:
            return name
    die("no %s column. The headings were: %s" % (what, ", ".join(fieldnames or ["(none)"])))


def main():
    if not USER or not KEY:
        skip(
            "no credentials, so the leaderboard was not checked and the page "
            "is unchanged. Add KAGGLE_USERNAME and KAGGLE_KEY as repository "
            "secrets to turn this on."
        )

    payload, content_type = fetch()
    print("  downloaded %d bytes (Content-Type %r)" % (len(payload), content_type))

    rows = rows_from(payload, content_type)
    if not rows:
        die("the leaderboard came back empty")
    fields = list(rows[0].keys())
    print("  %d rows, columns: %s" % (len(rows), ", ".join(fields)))

    team_col = column(fields, TEAM_COLUMNS, "team")

    wanted = TEAM.strip().casefold()
    hits = [i for i, row in enumerate(rows) if (row.get(team_col) or "").strip().casefold() == wanted]
    if not hits:
        sample = ", ".join((r.get(team_col) or "?") for r in rows[:5])
        die(
            "no row on the leaderboard for team %r. The first few teams were: "
            "%s. Set KAGGLE_TEAM if the name differs." % (TEAM, sample)
        )
    if len(hits) > 1:
        print("  note: %d rows carry that team name; taking the best." % len(hits))

    # The download is in leaderboard order, and Kaggle numbers tied scores
    # sequentially, so the row's position is the rank it shows.
    rank = hits[0] + 1
    score = None
    score_col = next((c for c in SCORE_COLUMNS if c in fields), None)
    if score_col:
        score = (rows[hits[0]].get(score_col) or "").strip()

    print("  %s is at position %d of %d%s"
          % (TEAM, rank, len(rows), (" with score %s" % score) if score else ""))

    page = open(PAGE, encoding="utf-8").read()
    pattern = re.compile(r'(<span class="stat-num" data-kaggle="rank" data-count=")(\d+)(">)([^<]*)(</span>)')
    found = pattern.search(page)
    if not found:
        die('no <span ... data-kaggle="rank"> in software.html')

    shown = "{:,}".format(rank)
    changed = found.group(2) != str(rank) or found.group(4) != shown
    if changed:
        print("  page: %s -> %s" % (found.group(4), shown))
        page = pattern.sub(
            lambda m: m.group(1) + str(rank) + m.group(3) + shown + m.group(5), page, count=1
        )
        open(PAGE, "w", encoding="utf-8").write(page)

    with open(RECORD, "w", encoding="utf-8") as handle:
        json.dump(
            {
                "competition": COMPETITION,
                "team": TEAM,
                "rank": rank,
                "entries": len(rows),
                "score": score,
            },
            handle,
            indent=2,
        )
        handle.write("\n")

    print("kaggle: rank %d%s" % (rank, "" if changed else " (page already current)"))


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Notice when a new package appears on the PyPI profile.

tools/pypi.py keeps the cards that already exist current. This answers a
different question, once a week: has anything new been published that the
site does not know about?

PyPI has no API that lists one user's projects, so this reads the profile
page and takes the project names out of it. That is scraping, and scraping
breaks, so it is written to break loudly and harmlessly: it writes a
record and prints what it found, and when something is new it prints the
name and exits non-zero so the run is marked and the notification says so.
It never edits the page. Adding a package to the site means writing a card
with real words in it, which is a person's job, not a scraper's.

Run it yourself with:  python3 -I tools/pypi_discover.py
"""

import json
import os
import re
import sys
import urllib.error
import urllib.request

USER = os.environ.get("PYPI_USER", "NivedhGovil")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = os.path.join(ROOT, "software.html")
RECORD = os.path.join(ROOT, "assets", "pypi-packages.json")
PROFILE = "https://pypi.org/user/%s/" % USER


def die(message):
    sys.stderr.write("discover: " + message + "\n")
    sys.exit(1)


def fetch(url):
    request = urllib.request.Request(
        url, headers={"User-Agent": "package-list-script", "Accept": "text/html"}
    )
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            return response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as err:
        if err.code == 404:
            die("PyPI has no user %r (HTTP 404). Set PYPI_USER." % USER)
        die("HTTP %s from %s" % (err.code, url))
    except urllib.error.URLError as err:
        die("could not reach PyPI: %s" % err.reason)


def names_on(html):
    """The profile lists each project as a link to /project/<name>/."""
    found = re.findall(r'href="/project/([^/"]+)/?"', html)
    # Keep the order PyPI gives, without duplicates.
    seen, out = set(), []
    for name in found:
        low = name.lower()
        if low not in seen:
            seen.add(low)
            out.append(name)
    return out


def main():
    html = fetch(PROFILE)

    # A bot check or a login wall is not an empty profile, and must not be
    # read as "every package was deleted".
    if "/project/" not in html:
        snippet = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html))[:160]
        die(
            "the profile page carried no project links at all, so it was "
            "probably not the profile: %r" % snippet
        )

    names = names_on(html)
    if not names:
        die("no project names could be read from the profile")

    print("  PyPI lists %d package(s) for %s: %s" % (len(names), USER, ", ".join(names)))

    page = open(PAGE, encoding="utf-8").read()
    on_site = sorted({m.lower() for m in re.findall(r'data-pkg="([^"]+)"', page)})
    print("  the site has a card for: %s" % (", ".join(on_site) or "(none)"))

    missing = [n for n in names if n.lower() not in on_site]
    gone = [n for n in on_site if n not in {x.lower() for x in names}]

    record = {"user": USER, "profile": PROFILE, "packages": names, "on_site": on_site,
              "missing_from_site": missing, "on_site_but_not_on_pypi": gone}
    with open(RECORD, "w", encoding="utf-8") as handle:
        json.dump(record, handle, indent=2)
        handle.write("\n")

    if gone:
        print("\n  NOTE: the site has a card for %s, which PyPI no longer lists."
              % ", ".join(gone))

    if missing:
        print("\n  %d package(s) on PyPI have no card on the site:" % len(missing))
        for name in missing:
            print("    %s  ->  https://pypi.org/project/%s/" % (name, name))
        print("\n  Nothing was changed. A card needs a sentence saying what the")
        print("  package does, which is worth writing rather than generating.")
        sys.exit(1)

    print("discover: every package on PyPI has a card.")


if __name__ == "__main__":
    main()

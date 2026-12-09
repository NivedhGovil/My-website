#!/usr/bin/env python3
"""Keep the package card on the Software page in step with PyPI.

The card states four things that change when a release is published: the
version, the Python it needs, the licence and whether it has any
dependencies. Those four live in software.html inside spans marked
data-pypi, and this rewrites them from the package's own metadata.

It does not touch the prose. If the package's summary on PyPI has
changed since the last run, it says so loudly in the log and leaves the
writing alone, because a sentence on a portfolio is someone's words and
not a field to be overwritten.

Run it yourself with:  python3 -I tools/pypi.py
"""

import json
import os
import re
import sys
import urllib.error
import urllib.request

PACKAGE = os.environ.get("PYPI_PACKAGE", "time-format-converter")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = os.path.join(ROOT, "software.html")
RECORD = os.path.join(ROOT, "assets", "package.json")


def die(message):
    sys.stderr.write("pypi: " + message + "\n")
    sys.exit(1)


def fetch():
    url = "https://pypi.org/pypi/%s/json" % PACKAGE
    request = urllib.request.Request(
        url, headers={"Accept": "application/json", "User-Agent": "package-card-script"}
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as err:
        die("HTTP %s from PyPI for %s" % (err.code, PACKAGE))
    except urllib.error.URLError as err:
        die("could not reach PyPI: %s" % err.reason)


def python_requirement(spec):
    """">=3.8" reads better on a page as "3.8 and up"."""
    if not spec:
        return None
    spec = spec.strip()
    match = re.fullmatch(r">=\s*(\d+(?:\.\d+)*)", spec)
    if match:
        return "%s and up" % match.group(1)
    return spec


def licence_name(info):
    """Prefer a short licence. Some packages put the whole MIT text in the
    license field, which is not a thing to print in a four-word row."""
    name = (info.get("license") or "").strip()
    if name and len(name) <= 24 and "\n" not in name:
        return name
    for classifier in info.get("classifiers") or []:
        if classifier.startswith("License :: OSI Approved :: "):
            short = classifier.split(" :: ")[-1]
            return short.replace(" License", "")
    return None


def dependencies(info):
    requires = info.get("requires_dist") or []
    # Extras are optional, so they are not what "dependencies: none" means.
    required = [r for r in requires if "extra ==" not in r]
    if not required:
        return "none"
    return str(len(required))


def set_link(page, key, url):
    """Point an <a data-pypi-link="Key"> at the URL PyPI lists for it.

    The documentation link moved once already between releases, which is
    exactly the sort of quiet rot this is here to prevent."""
    pattern = re.compile(
        r'(<a[^>]*\sdata-pypi-link="%s"[^>]*\shref=")([^"]*)(")' % re.escape(key)
    )
    found = pattern.search(page)
    if not found:
        return page, False
    if found.group(2) == url:
        return page, False
    print("  %-8s %s -> %s" % ("link", found.group(2), url))
    return pattern.sub(lambda m: m.group(1) + url + m.group(3), page, count=1), True


def set_field(page, field, value):
    """Replace the text inside <span data-pypi="field">...</span>."""
    pattern = re.compile(
        r'(<span data-pypi="%s">)([^<]*)(</span>)' % re.escape(field)
    )
    found = pattern.search(page)
    if not found:
        die('no <span data-pypi="%s"> in software.html' % field)
    before = found.group(2)
    if before == value:
        return page, False
    print("  %-8s %s -> %s" % (field, before, value))
    return pattern.sub(lambda m: m.group(1) + value + m.group(3), page, count=1), True


def main():
    payload = fetch()
    info = payload.get("info") or {}

    version = (info.get("version") or "").strip()
    if not re.fullmatch(r"[0-9][0-9A-Za-z.+!-]{0,31}", version):
        die("PyPI gave no usable version for %s (%r)" % (PACKAGE, version))

    fields = {
        "version": version,
        "python": python_requirement(info.get("requires_python")),
        "license": licence_name(info),
        "deps": dependencies(info),
    }

    page = open(PAGE, encoding="utf-8").read()
    changed = False
    for field, value in fields.items():
        # A field PyPI does not answer for is left as it stands rather
        # than blanked: a missing value is not the same as no value.
        if not value:
            print("  %-8s not given by PyPI, left as it is" % field)
            continue
        page, did = set_field(page, field, value)
        changed = changed or did

    for key, url in (info.get("project_urls") or {}).items():
        if url:
            page, did = set_link(page, key, url)
            changed = changed or did

    if changed:
        open(PAGE, "w", encoding="utf-8").write(page)

    # The prose on the card was written from the summary. If upstream has
    # reworded it, that is for a person to read and decide about.
    summary = (info.get("summary") or "").strip()
    previous = None
    if os.path.exists(RECORD):
        try:
            previous = (json.load(open(RECORD, encoding="utf-8")).get("summary") or "").strip()
        except (ValueError, OSError):
            previous = None
    if previous is not None and summary and summary != previous:
        print("\n  NOTE: the summary on PyPI has changed.")
        print("    was: %s" % previous)
        print("    now: %s" % summary)
        print("  The card's own wording was left alone. Update it by hand if it needs it.\n")

    record = {
        "package": PACKAGE,
        "version": version,
        "summary": summary,
        "requires_python": info.get("requires_python"),
        "license": fields["license"],
        "dependencies": fields["deps"],
        "urls": info.get("project_urls") or {},
        "releases": sorted((payload.get("releases") or {}).keys()),
    }
    with open(RECORD, "w", encoding="utf-8") as handle:
        json.dump(record, handle, indent=2)
        handle.write("\n")

    print("pypi: %s %s%s" % (PACKAGE, version, "" if changed else " (page already current)"))


if __name__ == "__main__":
    main()

# tagplacer

Automatic tag placement for BES AI Challenge snapshot archives.

## Setup

Requires Python 3.9+.

```sh
python3 -m venv .venv
.venv/bin/pip install -r tags/requirements.txt
```

## Usage

Run from the `tags/` directory:

```sh
# Summarise an archive: sheet, viewports, enabled categories and the number of tag targets
../.venv/bin/python -m tagplacer info ../data/snapshots/03_snapshot.zip
```

A target is an element with `source == "host"` whose category is enabled in
`settings/challenge.json` (and, when `skipAlreadyTaggedElements` is true, that is not
already referenced by an existing tag).

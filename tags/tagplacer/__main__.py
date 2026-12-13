"""Command line entry point: python -m tagplacer <command> ..."""

from __future__ import annotations

import argparse
import sys
from collections import Counter

from .snapshot import load_challenge, select_targets


def cmd_info(args: argparse.Namespace) -> int:
    challenge = load_challenge(args.archive)
    snap, settings = challenge.snapshot, challenge.settings
    targets = select_targets(challenge)

    print(f"archive:        {args.archive}")
    print(f"snapshotId:     {snap.snapshot_id}  (schema {snap.schema_version})")
    print(f"sheet:          {snap.sheet}")
    print(f"elements:       {len(snap.elements)}  sources={dict(Counter(e.source for e in snap.elements))}")
    print(f"existing tags:  {len(snap.existing_tags)}")
    print(f"settings:       ignoreLinkedElements={settings.ignore_linked_elements} "
          f"skipAlreadyTaggedElements={settings.skip_already_tagged_elements}")
    print("enabled categories:")
    for c in settings.categories.values():
        if c.enabled:
            print(f"  {c.id:<22} tag {c.tag_width} x {c.tag_height} mm")

    per_viewport = Counter(e.viewport_id for e in snap.elements)
    targets_per_viewport = Counter(t.viewport.id for t in targets)
    print("viewports:")
    for v in snap.viewports.values():
        print(f"  {v.id}  bounds={v.bounds}  elements={per_viewport.get(v.id, 0)}  "
              f"targets={targets_per_viewport.get(v.id, 0)}")

    by_category = Counter(t.element.category_id for t in targets)
    print(f"TARGETS:        {len(targets)}  {dict(by_category)}")
    return 0


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="tagplacer", description="Automatic tag placement")
    sub = parser.add_subparsers(dest="command", required=True)

    p_info = sub.add_parser("info", help="summarise a snapshot archive and its tag targets")
    p_info.add_argument("archive", help="path to a snapshot ZIP")
    p_info.set_defaults(func=cmd_info)

    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())

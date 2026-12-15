"""Command line entry point: python -m tagplacer <command> ..."""

from __future__ import annotations

import argparse
import sys
from collections import Counter
from pathlib import Path

from .agent import DEFAULT_MODEL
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


def cmd_place(args: argparse.Namespace) -> int:
    if not args.allow_external_ai:
        print("The agent sends coordinates from this drawing to an external AI provider. The assignment\n"
              "data is confidential: run it only when BES has authorised that (or on synthetic\n"
              "data such as samples/quick-start.zip). Re-run with --allow-external-ai to confirm.",
              file=sys.stderr)
        return 2

    from .output import result_document, write_json
    from .pipeline import run_pipeline

    stem = Path(args.archive).name.replace("_snapshot", "").replace(".zip", "")
    out = Path(args.out) if args.out else Path("../results") / f"{stem}_result.json"
    run = run_pipeline(load_challenge(args.archive), model=args.model)
    report = run["report"]

    write_json(out, result_document(run["board"]))
    write_json(out.with_name(f"{stem}_report.json"), report)
    print(f"placed {report['placed']}/{report['targets']}  runtime {report['runtime_s']} s  "
          f"LLM calls {report['llm']['calls']}  tokens in/out {report['llm']['input_tokens']}/"
          f"{report['llm']['output_tokens']}")
    print(f"result: {out}")
    return 0


def cmd_validate(args: argparse.Namespace) -> int:
    import json

    from .validate import validate

    report = validate(load_challenge(args.archive), json.loads(Path(args.result).read_text()))
    print(json.dumps(report, indent=2))
    return 0 if not report["format_errors"] and not report["hard_rule_violations"] else 1


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="tagplacer", description="Automatic tag placement")
    sub = parser.add_subparsers(dest="command", required=True)

    p_info = sub.add_parser("info", help="summarise a snapshot archive and its tag targets")
    p_info.add_argument("archive", help="path to a snapshot ZIP")
    p_info.set_defaults(func=cmd_info)

    p_place = sub.add_parser("place", help="place tags with the agent and write result.json")
    p_place.add_argument("archive", help="path to a snapshot ZIP")
    p_place.add_argument("--out", help="result path (default ../results/<name>_result.json)")
    p_place.add_argument("--allow-external-ai", action="store_true",
                         help="confirm that sending this drawing's data to the AI provider is authorised")
    p_place.add_argument("--model", default=DEFAULT_MODEL,
                         help=f"LangChain model 'provider:model' (default {DEFAULT_MODEL}), "
                              "e.g. openai:gpt-4.1, google_genai:gemini-2.5-pro, ollama:llama3.1")
    p_place.set_defaults(func=cmd_place)

    p_val = sub.add_parser("validate", help="re-check a result.json against every rule (no AI)")
    p_val.add_argument("archive", help="path to the snapshot ZIP the result was made for")
    p_val.add_argument("result", help="path to result.json")
    p_val.set_defaults(func=cmd_validate)

    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())

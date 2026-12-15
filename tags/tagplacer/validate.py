"""Independent check of a result.json: every placement is re-checked against all rules
(Board.check) with all the other tags of the file on the board. No AI involved."""

from __future__ import annotations

from typing import Any, Dict

from .board import Board, Placement
from .snapshot import Challenge, select_targets


def validate(challenge: Challenge, doc: Dict[str, Any]) -> Dict[str, Any]:
    board = Board(challenge, select_targets(challenge))
    errors = []
    if doc.get("snapshotId") != challenge.snapshot.snapshot_id:
        errors.append("snapshotId does not match the archive")
    for p in doc.get("placements", []):
        tid = p.get("targetId")
        if tid not in board.targets:
            errors.append(f"{tid}: not a tag target")
        elif tid in board.placements:
            errors.append(f"{tid}: more than one placement")
        else:
            t = board.targets[tid]
            x, y = p["position"]
            board.placements[tid] = Placement(tid, (x, y, x + t.tag_width, y + t.tag_height),
                                              [tuple(pt) for pt in p["leader"]], "")

    violations, warnings = {}, {}
    for tid, p in sorted(board.placements.items()):
        res = board.check(board.targets[tid], p.rect, p.leader)
        if res.violations:
            violations[tid] = res.violations
        for w in res.warnings:
            warnings[w[:2]] = warnings.get(w[:2], 0) + 1      # count per soft rule (S2, S3, ...)

    return {
        "targets": len(board.targets),
        "placed": len(board.placements),
        "missing": sorted(set(board.targets) - set(board.placements)),
        "format_errors": errors,
        "hard_rule_violations": violations,
        "soft_rule_warnings": dict(sorted(warnings.items())),
    }

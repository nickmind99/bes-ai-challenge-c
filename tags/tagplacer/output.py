"""Writing result.json (the output contract)."""

from __future__ import annotations

import json
from pathlib import Path

from .board import Board


def result_document(board: Board) -> dict:
    snap = board.challenge.snapshot
    placements = [{
        "targetId": tid,
        "position": [round(p.rect[0], 6), round(p.rect[1], 6)],
        "leader": [[round(x, 6), round(y, 6)] for x, y in p.leader],
    } for tid, p in sorted(board.placements.items())]
    return {"schemaVersion": snap.schema_version, "snapshotId": snap.snapshot_id, "placements": placements}


def write_json(path, data) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

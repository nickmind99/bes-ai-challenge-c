"""Pipeline.

1. Deterministic: select the elements that need a tag.
2. Deterministic: groups of neighbouring parallel elements get an ordered column of tags.
3. Agent: places the tag of every element still without one. Viewports run in parallel
   (one thread each); inside a viewport elements go one by one, so every agent sees the
   tags its neighbours already got. If the model fails, Python places the best valid spot.
4. Deterministic: an element whose spot was taken by its neighbours gets room by moving
   them (column tags stay put).
"""

from __future__ import annotations

import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable, Dict, List

from .agent import DEFAULT_MODEL, AgentOutcome, TagAgent
from .board import Board
from .groups import find_groups, place_group
from .snapshot import Challenge, Target, select_targets


def run_pipeline(challenge: Challenge, model: str = DEFAULT_MODEL,
                 log: Callable[[str], None] = print) -> Dict[str, Any]:
    started = time.time()
    targets = select_targets(challenge)          # deterministic
    board = Board(challenge, targets)            # deterministic obstacle map + rule check

    groups = find_groups(board, targets)         # deterministic columns for bundles
    columns = sum(place_group(board, group) for group in groups)
    column_tags = set(board.placements)

    agent = TagAgent(board, model=model)
    by_viewport: Dict[str, List[Target]] = defaultdict(list)
    for t in targets:
        if t.id not in board.placements:         # the agent only handles what is left
            by_viewport[t.viewport.id].append(t)

    fallback: Dict[str, str] = {}                # target -> why the model did not place it

    def run_viewport(vp_targets: List[Target]) -> List[AgentOutcome]:
        outcomes = []
        for n, target in enumerate(vp_targets, 1):
            out = agent.place(target)
            if not out.placed:
                with board.lock:
                    if board.place_best(target):
                        fallback[target.id] = out.note
            outcomes.append(out)
            status = "agent" if out.placed else "fallback" if target.id in fallback else "no spot yet"
            log(f"[{target.viewport.id} {n}/{len(vp_targets)}] {target.id} {status} "
                f"llm={out.llm_calls} {out.seconds}s")
        return outcomes

    with ThreadPoolExecutor(max_workers=max(1, len(by_viewport))) as pool:
        outcomes = [o for vp in pool.map(run_viewport, by_viewport.values()) for o in vp]

    moved_neighbours = [t.id for t in targets
                        if t.id not in board.placements and board.make_room(t, fixed=column_tags)]

    report = {
        "snapshotId": challenge.snapshot.snapshot_id,
        "targets": len(targets),
        "placed": len(board.placements),
        "groups": {"found": len(groups),
                   "placed_as_column": columns,
                   "tags_in_columns": len(targets) - sum(map(len, by_viewport.values()))},
        "placed_by_agent": sum(o.placed for o in outcomes),
        "placed_by_fallback": fallback,
        "placed_by_moving_neighbours": moved_neighbours,
        "missing": [t.id for t in targets if t.id not in board.placements],
        "runtime_s": round(time.time() - started, 1),
        # cost = input_tokens x provider input price + output_tokens x provider output price
        "llm": {"model": model, "calls": sum(o.llm_calls for o in outcomes),
                "input_tokens": sum(o.input_tokens for o in outcomes),
                "output_tokens": sum(o.output_tokens for o in outcomes)},
    }
    return {"board": board, "report": report}

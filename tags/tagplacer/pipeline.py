"""Pipeline: deterministic target selection, then the agent places each tag.

Viewports run in parallel (one thread each); inside a viewport elements go one by one,
so every agent sees the tags its neighbours already got.
"""

from __future__ import annotations

import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable, Dict, List

from .agent import DEFAULT_MODEL, AgentOutcome, TagAgent
from .board import Board
from .snapshot import Challenge, Target, select_targets


def run_pipeline(challenge: Challenge, model: str = DEFAULT_MODEL,
                 log: Callable[[str], None] = print) -> Dict[str, Any]:
    started = time.time()
    targets = select_targets(challenge)          # deterministic
    board = Board(challenge, targets)            # deterministic obstacle map + rule check
    agent = TagAgent(board, model=model)

    by_viewport: Dict[str, List[Target]] = defaultdict(list)
    for t in targets:
        by_viewport[t.viewport.id].append(t)

    def run_viewport(vp_targets: List[Target]) -> List[AgentOutcome]:
        outcomes = []
        for n, target in enumerate(vp_targets, 1):
            out = agent.place(target)
            outcomes.append(out)
            log(f"[{target.viewport.id} {n}/{len(vp_targets)}] {target.id} "
                f"{'placed' if out.placed else 'skipped'} llm={out.llm_calls} {out.seconds}s")
        return outcomes

    with ThreadPoolExecutor(max_workers=max(1, len(by_viewport))) as pool:
        outcomes = [o for group in pool.map(run_viewport, by_viewport.values()) for o in group]

    report = {
        "snapshotId": challenge.snapshot.snapshot_id,
        "targets": len(targets),
        "placed": len(board.placements),
        "skipped": {o.target_id: o.note for o in outcomes if not o.placed},
        "runtime_s": round(time.time() - started, 1),
        # cost = input_tokens x provider input price + output_tokens x provider output price
        "llm": {"model": model, "calls": sum(o.llm_calls for o in outcomes),
                "input_tokens": sum(o.input_tokens for o in outcomes),
                "output_tokens": sum(o.output_tokens for o in outcomes)},
    }
    return {"board": board, "report": report}

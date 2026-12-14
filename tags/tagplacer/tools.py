"""The agent's tool: place_tag, bound to one element.

A new tool is made for every element, so agents running in parallel threads never share state.
The deterministic rule check runs inside: an invalid placement is never stored.
"""

import json
from typing import List, Literal, Optional

from langchain_core.tools import tool

from .board import Board, CheckResult
from .snapshot import Target

Side = Literal["left", "right", "bottom", "top"]
Route = Literal["straight", "elbow", "shoulder"]


def _dump(obj) -> str:
    return json.dumps(obj, separators=(",", ":"))


def make_place_tool(board: Board, target: Target, options: List[CheckResult]):
    @tool
    def place_tag(option: Optional[int] = None, x: Optional[float] = None, y: Optional[float] = None,
                  attach_side: Optional[Side] = None, route: Route = "shoulder") -> str:
        """Place the tag. Either pass `option` (a number from the options list), or your own
        placement: x, y = LOWER-LEFT corner of the tag (sheet mm, Y up), attach_side = tag side
        the leader enters ('left' means the tag sits to the right of the anchor), route =
        'shoulder' (angled + short landing, preferred), 'elbow' (right angle) or 'straight'.
        The tag is placed only if it passes every hard rule; otherwise nothing changes and the
        violations are returned."""
        with board.lock:
            if option is not None:
                if not 0 <= option < len(options):
                    return _dump({"placed": False, "violations": [f"no option {option}"]})
                rect, leader = options[option].rect, options[option].leader
            elif x is not None and y is not None and attach_side is not None:
                rect, leader = board.proposal(target, float(x), float(y), attach_side, route)
            else:
                return _dump({"placed": False, "violations": ["pass `option`, or x, y and attach_side"]})
            res = board.place(target, rect, leader)
        return _dump({"placed": res.ok, **res.summary()})

    return place_tag

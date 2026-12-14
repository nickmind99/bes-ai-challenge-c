"""Groups: neighbouring parallel elements get their tags as one ordered column.

Atlas patterns: P02/P05/P13 local groups, P03 no group across an obstacle, P15 no long
chains, P07/P12/P14 ordered rows without crossings, P11 a tidy group beats the shortest leader.

1. find_groups: elements of the same category and direction whose anchors are close are
   linked, unless the line between them crosses other drawing geometry (a wall). Groups are
   capped in size so pairwise links do not chain across the whole drawing.
2. place_group: try a column of tags beside the group (left edges or right edges aligned,
   one row per element, rows in the order of the elements), nearest columns first. A column
   is kept only if every tag passes the full rule check; otherwise nothing is placed.
"""

from __future__ import annotations

import math
from typing import Dict, List

from shapely.geometry import LineString

from . import rules as R
from .board import Board
from .geometry import KIND_ELEMENT
from .snapshot import Target

LINK_DISTANCE = 10.0                          # mm between anchors of neighbouring elements
MAX_GROUP = 10                                # elements per group
COLUMN_GAPS = (3, 5, 8, 12, 16, 20, 25, 30)   # mm from the outermost anchor to the column
MAX_SHIFT_ROWS = 10                           # how far the column may slide up or down


def direction(target: Target) -> str:
    """'h' horizontal run, 'v' vertical run, 'c' compact or diagonal."""
    xs = [x for path in target.element.paths for x, _ in path]
    ys = [y for path in target.element.paths for _, y in path]
    if not xs:
        return "c"
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    return "v" if h > 2 * w else "h" if w > 2 * h else "c"


def find_groups(board: Board, targets: List[Target]) -> List[List[Target]]:
    group_of: Dict[str, List[Target]] = {t.id: [t] for t in targets}
    kind = {t.id: (t.viewport.id, t.element.category_id, direction(t)) for t in targets}

    pairs = []
    for i, a in enumerate(targets):
        for b in targets[i + 1:]:
            d = math.dist(a.element.anchor, b.element.anchor)
            if d <= LINK_DISTANCE and kind[a.id] == kind[b.id]:
                pairs.append((d, a, b))

    for _, a, b in sorted(pairs, key=lambda p: p[0]):         # closest neighbours first
        ga, gb = group_of[a.id], group_of[b.id]
        if ga is gb or len(ga) + len(gb) > MAX_GROUP:
            continue
        between = LineString([a.element.anchor, b.element.anchor])
        if any(o not in board.targets for o in board.static.owners_hit(between, KIND_ELEMENT)):
            continue                                            # something else lies between them
        ga += gb
        for t in gb:
            group_of[t.id] = ga

    unique = {id(g): g for g in group_of.values()}.values()
    return sorted((g for g in unique if len(g) > 1), key=len, reverse=True)


def place_group(board: Board, group: List[Target]) -> bool:
    """Place the whole group as one column, or nothing. Returns True when placed."""
    w, h = group[0].tag_width, group[0].tag_height
    step = h + R.TAG_GAP + 0.01                                # rows just over the minimum gap apart
    xs = [t.element.anchor[0] for t in group]
    ys = [t.element.anchor[1] for t in group]
    middle = sum(ys) / len(ys)

    tries = []
    for gap in COLUMN_GAPS:
        for shift in range(-MAX_SHIFT_ROWS, MAX_SHIFT_ROWS + 1):
            tries.append((gap + abs(shift) * step, gap, shift))
    for _, gap, shift in sorted(tries):                         # nearest columns first
        top = middle + (len(group) - 1) / 2 * step + shift * step   # centre of the top row
        for side in ("left", "right"):                          # tag side the leaders enter
            x0 = max(xs) + gap if side == "left" else min(xs) - gap - w
            for reverse in (True, False):                       # rows in element order, both ways
                ordered = sorted(group, key=lambda t: (t.element.anchor[1], t.element.anchor[0]),
                                 reverse=reverse)
                rows = [(x0, top - k * step - h / 2, x0 + w, top - k * step + h / 2)
                        for k in range(len(group))]
                if _place_all(board, ordered, rows, side):
                    return True
    return False


def _place_all(board: Board, targets: List[Target], rows, side: str) -> bool:
    placed = []
    for target, rect in zip(targets, rows):
        start, end = target.element.anchor, R.side_midpoint(rect, side)
        angled = abs(end[0] - start[0]) > R.LANDING + R.TOL and abs(end[1] - start[1]) > R.TOL
        leader = R.build_leader(start, end, side, "shoulder" if angled else "straight")
        if not board.place(target, rect, leader).ok:
            for tid in placed:                                  # all or nothing
                board.remove(tid)
            return False
        placed.append(target.id)
    return True

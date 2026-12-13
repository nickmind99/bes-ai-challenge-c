"""Placement rules: constants, tag/leader construction and soft-quality scoring.

HARD rules (a placement that breaks one is rejected by Board.check):
  H1  tag keeps its configured width x height (we always build it from settings)
  H2  tag rectangle completely inside its target viewport and inside the sheet
  H3  tag does not touch drawing geometry (paths and fills, any category, own element too)
  H4  tag does not touch existing annotations
  H5  tag keeps a minimum gap to other new tags
  H6  leader has 2..32 finite points, no zero-length segment, no self-intersection
  H7  leader starts at the anchor or on an allowed anchor segment
  H8  leader ends at the midpoint of a side of its own tag and never enters the tag
  H9  leader completely inside the target viewport and inside the sheet
  H10 leader does not cross or touch another leader (new or existing)
  H11 leader does not pass through another tag body; no other leader passes through this tag

SOFT rules (scored, reported as warnings, never block a placement):
  S1  short leader
  S2  few crossings of unrelated drawing geometry
  S3  straight or one bend; orthogonal segments
  S4  horizontal landing into a left/right tag side
  S5  some clearance between the tag and drawing geometry
  S6  alignment with nearby tags (shared left or right edge -> tidy columns)
"""

from __future__ import annotations

import math
from typing import List, Optional, Sequence, Tuple

Point = Tuple[float, float]
Rect = Tuple[float, float, float, float]  # x0, y0, x1, y1

# Side of the TAG the leader attaches to. "left" means the leader comes into the
# tag's left side, i.e. the tag sits to the right of the leader end.
SIDES = ("left", "right", "bottom", "top")

TOL = 1e-6                 # geometric tolerance for "on the anchor" / "at the midpoint"
TAG_GAP = 0.5              # H5: minimum gap between two new tags, mm
CLEARANCE = 0.5            # S5: preferred free margin around a tag, mm
START_TRIM = 0.05          # leader contact with geometry this close to its start is expected
MAX_LEADER_POINTS = 32
ALIGN_TOL = 0.05           # S6: edges closer than this count as aligned, mm
ALIGN_RADIUS = 40.0        # S6: only tags this close are considered neighbours, mm

# Soft score weights (lower score = better). Leader length is in mm.
W_LENGTH = 1.0
W_CROSSING = 15.0
W_BEND = 3.0
W_DIAGONAL = 1.5
W_NOT_HORIZONTAL_LANDING = 2.0
W_TIGHT = 2.0
W_ALIGNED = -4.0


def tag_rect_from_attach(attach: Point, side: str, w: float, h: float) -> Rect:
    """Rectangle whose `side` midpoint is `attach`."""
    x, y = attach
    if side == "left":
        return (x, y - h / 2, x + w, y + h / 2)
    if side == "right":
        return (x - w, y - h / 2, x, y + h / 2)
    if side == "bottom":
        return (x - w / 2, y, x + w / 2, y + h)
    if side == "top":
        return (x - w / 2, y - h, x + w / 2, y)
    raise ValueError(f"unknown side {side!r}")


def side_midpoint(rect: Rect, side: str) -> Point:
    x0, y0, x1, y1 = rect
    if side == "left":
        return (x0, (y0 + y1) / 2)
    if side == "right":
        return (x1, (y0 + y1) / 2)
    if side == "bottom":
        return ((x0 + x1) / 2, y0)
    if side == "top":
        return ((x0 + x1) / 2, y1)
    raise ValueError(f"unknown side {side!r}")


def side_of_endpoint(rect: Rect, end: Point) -> Optional[str]:
    for side in SIDES:
        mx, my = side_midpoint(rect, side)
        if abs(mx - end[0]) <= TOL and abs(my - end[1]) <= TOL:
            return side
    return None


def point_on_segment(a: Point, b: Point, t: float) -> Point:
    t = min(1.0, max(0.0, t))
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


def distance_to_segment(p: Point, a: Point, b: Point) -> float:
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    if L2 == 0:
        return math.dist(p, a)
    t = max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L2))
    return math.dist(p, (ax + t * dx, ay + t * dy))


def build_leader(start: Point, end: Point, side: str, route: str = "straight") -> List[Point]:
    """Leader from `start` (on the target) to `end` (tag side midpoint).

    route="straight": one segment.
    route="elbow":    one bend, last segment perpendicular to the tag side
                      (horizontal into left/right sides, vertical into top/bottom).
    """
    if route == "elbow":
        corner = (start[0], end[1]) if side in ("left", "right") else (end[0], start[1])
        pts = [start, corner, end]
    elif route == "straight":
        pts = [start, end]
    else:
        raise ValueError(f"unknown route {route!r} (use 'straight' or 'elbow')")
    # drop consecutive duplicates (e.g. an elbow whose corner coincides with an end)
    out: List[Point] = []
    for p in pts:
        p = (float(p[0]), float(p[1]))
        if not out or math.dist(out[-1], p) > TOL:
            out.append(p)
    return out


def leader_shape_metrics(leader: Sequence[Point], side: str):
    """(length, bends, diagonal segments, horizontal landing?)."""
    length = sum(math.dist(leader[i], leader[i + 1]) for i in range(len(leader) - 1))
    bends = max(0, len(leader) - 2)
    diagonal = 0
    for i in range(len(leader) - 1):
        dx = abs(leader[i + 1][0] - leader[i][0])
        dy = abs(leader[i + 1][1] - leader[i][1])
        if dx > TOL and dy > TOL:
            diagonal += 1
    last_dx = abs(leader[-1][0] - leader[-2][0])
    last_dy = abs(leader[-1][1] - leader[-2][1])
    if side in ("left", "right"):
        good_landing = last_dy <= TOL
    else:
        good_landing = last_dx <= TOL
    return length, bends, diagonal, good_landing


def soft_score(length: float, crossings: int, bends: int, diagonal: int,
               good_landing: bool, tight: bool, aligned: bool) -> float:
    return (W_LENGTH * length
            + W_CROSSING * crossings
            + W_BEND * bends
            + W_DIAGONAL * diagonal
            + (0.0 if good_landing else W_NOT_HORIZONTAL_LANDING)
            + (W_TIGHT if tight else 0.0)
            + (W_ALIGNED if aligned else 0.0))


def rect_inside(rect: Rect, bounds: Rect) -> bool:
    return (rect[0] >= bounds[0] - TOL and rect[1] >= bounds[1] - TOL
            and rect[2] <= bounds[2] + TOL and rect[3] <= bounds[3] + TOL)


def points_inside(points: Sequence[Point], bounds: Rect) -> bool:
    return all(bounds[0] - TOL <= x <= bounds[2] + TOL and bounds[1] - TOL <= y <= bounds[3] + TOL
               for x, y in points)

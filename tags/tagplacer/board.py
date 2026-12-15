"""The board: static obstacles + the tags placed so far.

Board.check is the rule check; Board.place stores a tag only if it passes every
hard rule. Board.candidates finds valid placements near an element, best first.
"""

from __future__ import annotations

import math
import threading
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, box

from . import rules as R
from .geometry import KIND_ELEMENT, KIND_EXISTING, StaticObstacles
from .rules import Point, Rect
from .snapshot import Challenge, Target

ROOM_RADIUS = 30.0  # mm: make_room takes off the tags within this distance of the blocked element


@dataclass
class Placement:
    target_id: str
    rect: Rect
    leader: List[Point]
    side: str


@dataclass
class CheckResult:
    ok: bool
    rect: Rect
    leader: List[Point]
    side: Optional[str]
    violations: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    metrics: Dict[str, Any] = field(default_factory=dict)

    def summary(self) -> Dict[str, Any]:
        return {
            "ok": self.ok,
            "position": [round(self.rect[0], 3), round(self.rect[1], 3)],
            "attach_side": self.side,
            "leader": [[round(x, 3), round(y, 3)] for x, y in self.leader],
            "violations": self.violations,
            "warnings": self.warnings,
            **self.metrics,
        }


def _fmt_owners(owners: Sequence[str], category_of: Dict[str, str], limit: int = 4) -> str:
    owners = list(owners)
    parts = [f"{o} ({category_of.get(o, 'annotation')})" for o in owners[:limit]]
    if len(owners) > limit:
        parts.append(f"+{len(owners) - limit} more")
    return ", ".join(parts)


def _trimmed(leader: Sequence[Point]) -> LineString:
    """Leader without its first START_TRIM mm: contact at the anchor is expected."""
    (x0, y0), (x1, y1) = leader[0], leader[1]
    seg = math.dist((x0, y0), (x1, y1))
    if seg > R.START_TRIM:
        k = R.START_TRIM / seg
        pts = [(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)] + list(leader[1:])
    else:
        pts = list(leader[1:])
    if len(pts) < 2:
        return LineString([leader[-1], leader[-1]])
    return LineString(pts)


class Board:
    def __init__(self, challenge: Challenge, targets: Sequence[Target]):
        self.challenge = challenge
        self.sheet: Rect = challenge.snapshot.sheet
        self.static = StaticObstacles(challenge)
        self.targets: Dict[str, Target] = {t.id: t for t in targets}
        self.placements: Dict[str, Placement] = {}
        self._cache = None
        self.category_name = {c.id: c.name for c in challenge.settings.categories.values()}
        # agents of different viewports run in parallel threads; board reads/writes take this lock
        self.lock = threading.RLock()

    # ------------------------------------------------------------------ placed tags index

    def _placed(self):
        """STRtrees over placed tag bodies and leaders, rebuilt after each change."""
        if self._cache is None:
            ids = list(self.placements)
            rects = [box(*self.placements[i].rect) for i in ids]
            leaders = [LineString(self.placements[i].leader) for i in ids]
            self._cache = {
                "ids": np.array(ids, dtype=object),
                "rect_tree": STRtree(rects) if rects else None,
                "leader_tree": STRtree(leaders) if leaders else None,
                "bounds": np.array([self.placements[i].rect for i in ids]).reshape(-1, 4),
            }
        return self._cache

    def _placed_hits(self, geom, which: str, exclude: str) -> List[str]:
        cache = self._placed()
        tree = cache[f"{which}_tree"]
        if tree is None:
            return []
        # within R.TOL, not exact contact: rounding in result.json must not create a touch
        hits = tree.query(geom, predicate="dwithin", distance=R.TOL)
        return sorted({cache["ids"][i] for i in hits if cache["ids"][i] != exclude})

    # ------------------------------------------------------------------ rule check

    def check(self, target: Target, rect: Rect, leader: Sequence[Point]) -> CheckResult:
        """Evaluate one placement against every hard rule (violations) and soft rule (warnings, score)."""
        leader = [(float(x), float(y)) for x, y in leader]
        res = CheckResult(ok=False, rect=tuple(float(v) for v in rect), leader=leader, side=None)
        v, w = res.violations, res.warnings
        vp = target.viewport.bounds
        x0, y0, x1, y1 = res.rect
        el = target.element

        # H1 size
        if abs((x1 - x0) - target.tag_width) > 1e-6 or abs((y1 - y0) - target.tag_height) > 1e-6:
            v.append(f"H1 tag must be exactly {target.tag_width} x {target.tag_height} mm")
        # H2 inside viewport and sheet
        if not R.rect_inside(res.rect, vp):
            v.append(f"H2 tag is outside its viewport {target.viewport.id} {list(vp)}")
        if not R.rect_inside(res.rect, self.sheet):
            v.append("H2 tag is outside the sheet")

        # H6 leader shape
        if not (2 <= len(leader) <= R.MAX_LEADER_POINTS):
            v.append(f"H6 leader must have 2..{R.MAX_LEADER_POINTS} points")
            return res
        if not all(math.isfinite(c) for p in leader for c in p):
            v.append("H6 leader has non-finite coordinates")
            return res
        if any(math.dist(leader[i], leader[i + 1]) <= R.TOL for i in range(len(leader) - 1)):
            v.append("H6 leader has a zero-length segment")
        line = LineString(leader)
        if not line.is_simple:
            v.append("H6 leader intersects itself")

        # H7 start on the anchor / anchor segment
        d = math.dist(leader[0], el.anchor)
        for a, b in el.anchor_segments:
            d = min(d, R.distance_to_segment(leader[0], a, b))
        if d > R.TOL:
            v.append("H7 leader must start at the anchor or on the anchor segment")

        # H8 end at a side midpoint, never through the own tag
        res.side = R.side_of_endpoint(res.rect, leader[-1])
        if res.side is None:
            v.append("H8 leader must end exactly at the midpoint of a tag side")
        if line.intersects(box(x0 + 1e-4, y0 + 1e-4, x1 - 1e-4, y1 - 1e-4)):
            v.append("H8 leader passes through its own tag")

        # H9 leader inside viewport and sheet
        if not R.points_inside(leader, vp):
            v.append(f"H9 leader leaves its viewport {target.viewport.id}")
        if not R.points_inside(leader, self.sheet):
            v.append("H9 leader leaves the sheet")

        # H3/H4 tag vs drawing geometry and existing annotations
        rect_geom = box(*res.rect)
        hit_el = self.static.owners_hit(rect_geom, KIND_ELEMENT)
        if hit_el:
            own = " (including its own element)" if el.id in hit_el else ""
            v.append(f"H3 tag overlaps drawing geometry{own}: {_fmt_owners(hit_el, self.static.category_of)}")
        if self.static.owners_hit(rect_geom, KIND_EXISTING):
            v.append("H4 tag overlaps an existing annotation")
        trimmed = _trimmed(leader)
        if self.static.owners_hit(trimmed, KIND_EXISTING):
            v.append("H10 leader touches an existing annotation")

        # H5/H10/H11 vs the other new tags
        near = self._placed_hits(rect_geom.buffer(R.TAG_GAP, join_style="mitre"), "rect", el.id)
        if near:
            v.append(f"H5 tag overlaps or is closer than {R.TAG_GAP} mm to the tag of {', '.join(near)}")
        covered = self._placed_hits(rect_geom, "leader", el.id)
        if covered:
            v.append(f"H11 tag would cover the leader of {', '.join(covered)}")
        through = self._placed_hits(line, "rect", el.id)
        if through:
            v.append(f"H11 leader passes through the tag of {', '.join(through)}")
        crossed = self._placed_hits(line, "leader", el.id)
        if crossed:
            v.append(f"H10 leader crosses or touches the leader of {', '.join(crossed)}")

        # soft rules
        side = res.side or "left"
        length, bends, good_landing = R.leader_shape_metrics(leader, side)
        crossing_owners = [o for o in self.static.owners_hit(trimmed, KIND_ELEMENT) if o != el.id]
        tight = bool(self.static.owners_hit(rect_geom.buffer(R.CLEARANCE, join_style="mitre"), KIND_ELEMENT))
        aligned_with = self._aligned_with(target, res.rect)
        res.metrics = {
            "leader_length": round(length, 2),
            "bends": bends,
            "geometry_crossings": len(crossing_owners),
            "aligned_with": aligned_with,
            "score": round(R.soft_score(length, len(crossing_owners), bends,
                                        good_landing, tight, bool(aligned_with)), 2),
        }
        if crossing_owners:
            w.append(f"S2 leader crosses {len(crossing_owners)} unrelated element(s): "
                     f"{_fmt_owners(crossing_owners, self.static.category_of)}")
        if bends > 1:
            w.append(f"S3 leader has {bends} bends; one is usually enough")
        if bends == 0:
            w.append("S3 straight leader; an angled leader with a short landing reads better")
        if not good_landing:
            w.append("S4 last leader segment is not perpendicular to the tag side")
        if tight:
            w.append(f"S5 tag is closer than {R.CLEARANCE} mm to drawing geometry")

        res.ok = not v
        return res

    def _placed_near(self, target: Target, point: Point, radius: float) -> List[Tuple[float, str, Placement]]:
        """Other tags in the target's viewport whose centre is within radius of point, nearest first."""
        out = []
        for pid, p in self.placements.items():
            if pid == target.id or self.targets[pid].viewport.id != target.viewport.id:
                continue
            dist = math.dist(((p.rect[0] + p.rect[2]) / 2, (p.rect[1] + p.rect[3]) / 2), point)
            if dist <= radius:
                out.append((dist, pid, p))
        return sorted(out, key=lambda n: n[0])

    def _aligned_with(self, target: Target, rect: Rect) -> List[str]:
        centre = ((rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2)
        return sorted(pid for _, pid, p in self._placed_near(target, centre, R.ALIGN_RADIUS)
                      if abs(p.rect[0] - rect[0]) <= R.ALIGN_TOL or abs(p.rect[2] - rect[2]) <= R.ALIGN_TOL)

    def place(self, target: Target, rect: Rect, leader: Sequence[Point]) -> CheckResult:
        """Store the tag only if it passes every hard rule. Replaces the element's older tag
        (check() already ignores the element's own tag)."""
        res = self.check(target, rect, leader)
        if res.ok:
            self.placements[target.id] = Placement(target.id, res.rect, res.leader, res.side)
            self._cache = None
        return res

    def place_best(self, target: Target) -> bool:
        """Place the tag at the best valid spot near the element (the deterministic choice)."""
        best = self.candidates(target, k=1)
        return bool(best) and self.place(target, best[0].rect, best[0].leader).ok

    def remove(self, target_id: str) -> Optional[Placement]:
        """Take a tag off the board (returns it, or None)."""
        self._cache = None
        return self.placements.pop(target_id, None)

    def make_room(self, target: Target, fixed: Set[str] = frozenset()) -> bool:
        """For a target with no free spot: take off the tags around it (except `fixed` ones),
        place this one first, then put the others back (old spot if still valid, else their
        best new one). Everything is undone if any of them cannot be put back."""
        removed = {pid: p for _, pid, p in self._placed_near(target, target.element.anchor, ROOM_RADIUS)
                   if pid not in fixed}
        for pid in removed:
            del self.placements[pid]
        self._cache = None

        ok = self.place_best(target) and all(
            self.place(self.targets[pid], old.rect, old.leader).ok or self.place_best(self.targets[pid])
            for pid, old in removed.items())
        if not ok:                                               # undo: the old tags were valid together
            self.placements.pop(target.id, None)
            self.placements.update(removed)
            self._cache = None
        return ok

    # ------------------------------------------------------------------ candidate search

    def proposal(self, target: Target, x: float, y: float, side: str, route: str = "straight"):
        """Rectangle + leader (from the anchor) for a tag whose lower-left corner is (x, y)."""
        rect = (x, y, x + target.tag_width, y + target.tag_height)
        return rect, R.build_leader(target.element.anchor, R.side_midpoint(rect, side), side, route)

    def start_points(self, target: Target) -> List[Point]:
        """The anchor plus a few points along the allowed anchor segment."""
        pts = [target.element.anchor]
        for a, b in target.element.anchor_segments[:1]:
            ts = (0.0, 0.25, 0.5, 0.75, 1.0) if math.dist(a, b) > 5 else (0.0, 0.5, 1.0)
            pts += [R.point_on_segment(a, b, t) for t in ts]
        out: List[Point] = []
        for p in pts:
            if all(math.dist(p, q) > 0.01 for q in out):
                out.append(p)
        return out

    def candidates(self, target: Target, k: int = 6, max_rects: int = 200,
                   max_full_checks: int = 60) -> List[CheckResult]:
        """Up to k valid placements near the element, best (lowest score) first.

        Tag rectangles on a grid around the leader start points are screened in bulk
        (viewport, drawing geometry, placed tags), the nearest free ones get straight and
        one-bend leaders, those are screened and scored, and the best are confirmed with
        the full check.
        """
        w, h = target.tag_width, target.tag_height
        step = h + R.TAG_GAP
        rows = [0.0] + [s * n * step for n in (1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20) for s in (1, -1)]
        dx_out = (1.5, 3, 5, 8, 12, 16, 20, 25, 30, 40, 50, 60)
        dy_out = (1.5, 3, 5, 8, 12, 16, 20, 25, 30, 40)
        dx_lat = (0.0, 4, -4, 8, -8, 12, -12, 20, -20, 30, -30)

        recs = []  # (start x, start y, attach x, attach y, side)
        for sx, sy in self.start_points(target):
            for sd in R.SIDES:
                if sd in ("left", "right"):
                    sign = 1 if sd == "left" else -1
                    recs += [(sx, sy, sx + sign * dx, sy + dy, sd) for dx in dx_out for dy in rows]
                else:
                    sign = 1 if sd == "bottom" else -1
                    recs += [(sx, sy, sx + dx, sy + sign * dy, sd) for dy in dy_out for dx in dx_lat]
        S = np.array([(r[0], r[1]) for r in recs])
        A = np.array([(r[2], r[3]) for r in recs])
        side_arr = np.array([r[4] for r in recs], dtype=object)
        x0 = np.where(side_arr == "left", A[:, 0], np.where(side_arr == "right", A[:, 0] - w, A[:, 0] - w / 2))
        y0 = np.where(np.isin(side_arr, ["left", "right"]), A[:, 1] - h / 2,
                      np.where(side_arr == "bottom", A[:, 1], A[:, 1] - h))
        rects = np.stack([x0, y0, x0 + w, y0 + h], axis=1)

        # inside viewport and sheet
        vp, sh = target.viewport.bounds, self.sheet
        lo = np.maximum(vp[:2], sh[:2]) - R.TOL
        hi = np.minimum(vp[2:], sh[2:]) + R.TOL
        idx = np.nonzero((rects[:, 0] >= lo[0]) & (rects[:, 1] >= lo[1])
                         & (rects[:, 2] <= hi[0]) & (rects[:, 3] <= hi[1]))[0]
        if len(idx) == 0:
            return []

        # tag body free of drawing geometry, existing annotations, placed tags and leaders
        boxes = shapely.box(rects[idx, 0], rects[idx, 1], rects[idx, 2], rects[idx, 3])
        ok = np.ones(len(idx), dtype=bool)
        hit_i, _ = self.static.bulk_hits(boxes)
        ok[np.unique(hit_i)] = False
        cache = self._placed()
        others = cache["ids"] != target.id
        if cache["rect_tree"] is not None:
            qi, qj = cache["rect_tree"].query(shapely.buffer(boxes, R.TAG_GAP, join_style="mitre"),
                                              predicate="intersects")
            ok[np.unique(qi[others[qj]])] = False
            qi, qj = cache["leader_tree"].query(boxes, predicate="intersects")
            ok[np.unique(qi[others[qj]])] = False
        idx, boxes = idx[ok], boxes[ok]
        if len(idx) == 0:
            return []
        # nearest free rectangles only: the score is at least the leader length
        near = np.argsort(np.hypot(A[idx, 0] - S[idx, 0], A[idx, 1] - S[idx, 1]), kind="stable")[:max_rects]
        idx, boxes = idx[near], boxes[near]

        # leaders: straight; with an offset also elbow and shoulder (angled + short landing)
        lead_rect, lead_pts = [], []
        for n, i in enumerate(idx):
            sd, start, end = side_arr[i], (S[i, 0], S[i, 1]), (A[i, 0], A[i, 1])
            axis = 1 if sd in ("left", "right") else 0
            routes = ["straight"]
            if abs(end[axis] - start[axis]) > R.TOL:
                routes.append("elbow")
                if abs(end[1 - axis] - start[1 - axis]) > R.LANDING + R.TOL:
                    routes.append("shoulder")
            for route in routes:
                pts = R.build_leader(start, end, sd, route)
                if len(pts) >= 2:
                    lead_rect.append(n)
                    lead_pts.append(pts)
        if not lead_pts:
            return []
        lead_rect = np.array(lead_rect)
        lines = np.array([LineString(p) for p in lead_pts], dtype=object)
        trimmed = np.array([_trimmed(p) for p in lead_pts], dtype=object)
        valid = np.ones(len(lines), dtype=bool)

        # leaders: existing annotations are hard, drawing geometry is counted (soft)
        li, oj = self.static.bulk_hits(trimmed)
        kinds = self.static.kinds[oj]
        valid[np.unique(li[kinds == KIND_EXISTING])] = False
        crossings = np.zeros(len(lines), dtype=int)
        el_mask = (kinds == KIND_ELEMENT) & (self.static.owners[oj] != target.id)
        for a, _ in {(int(a), self.static.owners[b]) for a, b in zip(li[el_mask], oj[el_mask])}:
            crossings[a] += 1
        if cache["rect_tree"] is not None:
            qi, qj = cache["rect_tree"].query(lines, predicate="intersects")
            valid[np.unique(qi[others[qj]])] = False
            qi, qj = cache["leader_tree"].query(lines, predicate="intersects")
            valid[np.unique(qi[others[qj]])] = False

        # soft: clearance around the tag, alignment with nearby tags
        ti, tj = self.static.bulk_hits(shapely.buffer(boxes[lead_rect], R.CLEARANCE, join_style="mitre"))
        tight = np.zeros(len(lines), dtype=bool)
        tight[np.unique(ti[self.static.kinds[tj] == KIND_ELEMENT])] = True
        aligned = np.zeros(len(lines), dtype=bool)
        if len(cache["ids"]):
            same_vp = np.array([self.targets[i].viewport.id == target.viewport.id and i != target.id
                                for i in cache["ids"]])
            pb = cache["bounds"][same_vp]
            if len(pb):
                cr = rects[idx[lead_rect]]
                pc, cc = (pb[:, :2] + pb[:, 2:]) / 2, (cr[:, :2] + cr[:, 2:]) / 2
                dist = np.hypot(cc[:, None, 0] - pc[None, :, 0], cc[:, None, 1] - pc[None, :, 1])
                edge = ((np.abs(cr[:, None, 0] - pb[None, :, 0]) <= R.ALIGN_TOL)
                        | (np.abs(cr[:, None, 2] - pb[None, :, 2]) <= R.ALIGN_TOL))
                aligned = ((dist <= R.ALIGN_RADIUS) & edge).any(axis=1)

        scores = np.full(len(lines), np.inf)
        for n in np.nonzero(valid)[0]:
            length, bends, landing = R.leader_shape_metrics(lead_pts[n], side_arr[idx[lead_rect[n]]])
            scores[n] = R.soft_score(length, int(crossings[n]), bends, landing,
                                     bool(tight[n]), bool(aligned[n]))

        results: List[CheckResult] = []
        for n in [n for n in np.argsort(scores, kind="stable") if np.isfinite(scores[n])][:max_full_checks]:
            res = self.check(target, tuple(rects[idx[lead_rect[n]]]), lead_pts[n])
            if res.ok:
                results.append(res)
                if len(results) >= k:
                    break
        return results

    def target_context(self, target: Target, radius: float = 40.0) -> Dict[str, Any]:
        """Compact description of a target and its surroundings."""
        el = target.element
        xs = [x for path in el.paths for x, _ in path] or [el.anchor[0]]
        ys = [y for path in el.paths for _, y in path] or [el.anchor[1]]
        bw, bh = max(xs) - min(xs), max(ys) - min(ys)
        shape = "vertical run" if bh > 2 * bw else "horizontal run" if bw > 2 * bh else "compact / diagonal"
        ax, ay = el.anchor
        nearby = [{"target": pid, "position": [round(p.rect[0], 3), round(p.rect[1], 3)], "attach_side": p.side}
                  for _, pid, p in self._placed_near(target, el.anchor, radius)]
        # elements nearby that still need a tag: their order and the space they will need
        neighbours = []
        for t in self.targets.values():
            if t.id == target.id or t.id in self.placements or t.viewport.id != target.viewport.id:
                continue
            dist = math.dist(t.element.anchor, el.anchor)
            if dist <= radius:
                neighbours.append((dist, {"target": t.id, "anchor": [round(t.element.anchor[0], 3),
                                                                     round(t.element.anchor[1], 3)]}))
        neighbours.sort(key=lambda t: t[0])
        return {
            "target": el.id,
            "category": self.category_name.get(el.category_id, el.category_id),
            "tag_size": [target.tag_width, target.tag_height],
            "anchor": [round(ax, 3), round(ay, 3)],
            "element_bbox": [round(min(xs), 3), round(min(ys), 3), round(max(xs), 3), round(max(ys), 3)],
            "element_shape": shape,
            "viewport": {"id": target.viewport.id, "bounds": [round(v, 3) for v in target.viewport.bounds]},
            "nearby_tags": nearby[:10],
            "untagged_neighbours": [n for _, n in neighbours[:10]],
        }

"""Static obstacle map: everything already on the sheet that a new tag must respect.

Obstacles are
  * element geometry  - every path (LineString) and every fill (Polygon with holes)
                        of every element, including disabled categories and the
                        targets themselves; linked elements only when
                        ignoreLinkedElements is false
  * existing tags     - their boxes, leaders, annotation paths and text boxes

All of them go into one shapely STRtree so "what touches this rectangle / line?"
is answered without scanning tens of thousands of shapes.
"""

from __future__ import annotations

from typing import List, Tuple

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Polygon, box

from .snapshot import Challenge

KIND_ELEMENT = 0   # drawing geometry: a tag must not touch it, a leader should avoid it
KIND_EXISTING = 1  # existing annotation: neither tag nor leader may touch it


def _valid_polygon(outer, holes):
    if len(outer) < 3:
        return None
    poly = Polygon(outer, [h for h in holes if len(h) >= 3])
    if not poly.is_valid:
        poly = shapely.make_valid(poly)
    return None if poly.is_empty else poly


class StaticObstacles:
    def __init__(self, challenge: Challenge):
        snap, settings = challenge.snapshot, challenge.settings
        geoms: List[object] = []
        owners: List[str] = []
        kinds: List[int] = []

        def add(geom, owner: str, kind: int) -> None:
            if geom is not None and not geom.is_empty:
                geoms.append(geom)
                owners.append(owner)
                kinds.append(kind)

        for el in snap.elements:
            if el.source != "host" and settings.ignore_linked_elements:
                continue
            for path in el.paths:
                if len(path) >= 2:
                    line = LineString(path)
                    add(line if line.length > 0 else line.centroid, el.id, KIND_ELEMENT)
                elif len(path) == 1:
                    add(shapely.Point(path[0]), el.id, KIND_ELEMENT)
            for fill in el.fills:
                add(_valid_polygon(fill.outer, fill.holes), el.id, KIND_ELEMENT)

        for i, tag in enumerate(snap.existing_tags):
            owner = f"existing-tag-{i}"
            add(box(*tag.box), owner, KIND_EXISTING)
            if len(tag.leader) >= 2:
                add(LineString(tag.leader), owner, KIND_EXISTING)
            for path in tag.annotation_paths:
                if len(path) >= 2:
                    add(LineString(path), owner, KIND_EXISTING)
            for frame in tag.text_boxes:
                add(_valid_polygon(frame, []), owner, KIND_EXISTING)

        self.geoms = np.array(geoms, dtype=object)
        self.owners = np.array(owners, dtype=object)
        self.kinds = np.array(kinds, dtype=np.int8)
        self.tree = STRtree(self.geoms)
        self.category_of = {el.id: el.category_id for el in snap.elements}

    def __len__(self) -> int:
        return len(self.geoms)

    # ------------------------------------------------------------------ single queries

    def hits(self, geom) -> List[int]:
        """Indices of obstacles that intersect (or touch) geom."""
        return list(self.tree.query(geom, predicate="intersects"))

    def owners_hit(self, geom, kind: int) -> List[str]:
        idx = [i for i in self.hits(geom) if self.kinds[i] == kind]
        return sorted({self.owners[i] for i in idx})

    # ------------------------------------------------------------------ bulk queries

    def bulk_hits(self, geoms) -> Tuple[np.ndarray, np.ndarray]:
        """For an array of shapes: pairs (shape index, obstacle index) that intersect."""
        if len(geoms) == 0:
            return np.empty(0, dtype=int), np.empty(0, dtype=int)
        pairs = self.tree.query(np.asarray(geoms, dtype=object), predicate="intersects")
        return pairs[0], pairs[1]

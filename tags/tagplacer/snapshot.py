"""Reading a snapshot ZIP and selecting the elements that need a tag.

An archive contains exactly two files:
    snapshot.json           - the drawing (sheet, viewports, elements, existing tags)
    settings/challenge.json - which categories to tag and the tag size per category

The archive is only read, never modified.
"""

from __future__ import annotations

import json
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

Point = Tuple[float, float]
Bounds = Tuple[float, float, float, float]  # (minX, minY, maxX, maxY)

SNAPSHOT_FILE = "snapshot.json"
SETTINGS_FILE = "settings/challenge.json"


@dataclass
class Viewport:
    id: str
    bounds: Bounds


@dataclass
class Fill:
    outer: List[Point]
    holes: List[List[Point]]


@dataclass
class Element:
    id: str
    viewport_id: str
    source: str  # "host" or "link"
    category_id: str
    paths: List[List[Point]]
    fills: List[Fill]
    anchor: Optional[Point]
    anchor_segments: List[Tuple[Point, Point]]


@dataclass
class ExistingTag:
    box: Bounds
    leader: List[Point]
    viewport_id: Optional[str]
    target_ids: List[str]
    annotation_paths: List[List[Point]]
    text_boxes: List[List[Point]]


@dataclass
class Category:
    id: str
    name: str
    enabled: bool
    tag_width: float
    tag_height: float


@dataclass
class Settings:
    ignore_linked_elements: bool
    skip_already_tagged_elements: bool
    categories: Dict[str, Category]


@dataclass
class Snapshot:
    schema_version: str
    snapshot_id: str
    sheet: Bounds
    viewports: Dict[str, Viewport]
    elements: List[Element]
    existing_tags: List[ExistingTag]
    capture_warnings: List[str] = field(default_factory=list)


@dataclass
class Challenge:
    snapshot: Snapshot
    settings: Settings


@dataclass
class Target:
    """A host element that must receive a tag."""

    element: Element
    viewport: Viewport
    tag_width: float
    tag_height: float

    @property
    def id(self) -> str:
        return self.element.id


# --------------------------------------------------------------------------- parsing


def _point(p) -> Point:
    return (float(p[0]), float(p[1]))


def _bounds(b) -> Bounds:
    x0, y0, x1, y1 = (float(v) for v in b)
    if x1 <= x0 or y1 <= y0:
        raise ValueError(f"invalid bounds {b}")
    return (x0, y0, x1, y1)


def _element(raw: dict) -> Element:
    fills = []
    for f in raw.get("fills") or []:
        rings = [[_point(p) for p in ring] for ring in f["rings"]]
        if rings:
            fills.append(Fill(outer=rings[0], holes=rings[1:]))
    region = raw.get("anchorRegion") or {}
    segments = []
    if region.get("type") == "segments":
        segments = [(_point(a), _point(b)) for a, b in region.get("segments", [])]
    anchor = raw.get("anchor")
    return Element(
        id=raw["id"],
        viewport_id=raw.get("viewportId", ""),
        source=raw["source"],
        category_id=raw["categoryId"],
        paths=[[_point(p) for p in path] for path in raw.get("geometry") or []],
        fills=fills,
        anchor=_point(anchor) if anchor is not None else None,
        anchor_segments=segments,
    )


def _existing_tag(raw: dict) -> ExistingTag:
    ids = list(raw.get("targetIds") or [])
    if raw.get("targetId"):
        ids.append(raw["targetId"])
    return ExistingTag(
        box=_bounds(raw["box"]),
        leader=[_point(p) for p in raw.get("leader") or []],
        viewport_id=raw.get("viewportId"),
        target_ids=ids,
        annotation_paths=[[_point(p) for p in path] for path in raw.get("annotationPaths") or []],
        text_boxes=[[_point(p) for p in box] for box in raw.get("textBoxes") or []],
    )


def _settings(raw: dict) -> Settings:
    placement = raw.get("placement") or {}
    categories = {}
    for c in raw["categories"]:
        size = c["tagSize"]
        categories[c["id"]] = Category(
            id=c["id"],
            name=c.get("name", c["id"]),
            enabled=bool(c["enabled"]),
            tag_width=float(size["width"]),
            tag_height=float(size["height"]),
        )
    return Settings(
        ignore_linked_elements=bool(placement.get("ignoreLinkedElements", False)),
        skip_already_tagged_elements=bool(placement.get("skipAlreadyTaggedElements", True)),
        categories=categories,
    )


def parse_challenge(snapshot_raw: dict, settings_raw: dict) -> Challenge:
    if (snapshot_raw.get("snapshotId") != settings_raw.get("snapshotId")
            or snapshot_raw.get("schemaVersion") != settings_raw.get("schemaVersion")):
        raise ValueError("snapshot.json and settings/challenge.json do not match (snapshotId/schemaVersion)")
    snapshot = Snapshot(
        schema_version=snapshot_raw["schemaVersion"],
        snapshot_id=snapshot_raw["snapshotId"],
        sheet=_bounds(snapshot_raw["bounds"]),
        viewports={v["id"]: Viewport(v["id"], _bounds(v["bounds"])) for v in snapshot_raw["viewports"]},
        elements=[_element(e) for e in snapshot_raw["elements"]],
        existing_tags=[_existing_tag(t) for t in snapshot_raw.get("existingTags") or []],
        capture_warnings=list(snapshot_raw.get("captureWarnings") or []),
    )
    return Challenge(snapshot=snapshot, settings=_settings(settings_raw))


def load_challenge(zip_path) -> Challenge:
    """Read snapshot.json and settings/challenge.json from a snapshot ZIP."""
    with zipfile.ZipFile(Path(zip_path)) as zf:
        names = set(zf.namelist())
        for required in (SNAPSHOT_FILE, SETTINGS_FILE):
            if required not in names:
                raise ValueError(f"{zip_path}: missing {required}")
        snapshot_raw = json.loads(zf.read(SNAPSHOT_FILE))
        settings_raw = json.loads(zf.read(SETTINGS_FILE))
    return parse_challenge(snapshot_raw, settings_raw)


# --------------------------------------------------------------------------- targets


def already_tagged_ids(snapshot: Snapshot) -> set:
    return {tid for tag in snapshot.existing_tags for tid in tag.target_ids}


def select_targets(challenge: Challenge) -> List[Target]:
    """Elements that need a tag.

    A tag is required when ALL hold:
      1. source == "host"                  (linked elements are never tagged)
      2. its category is enabled in settings
      3. it is not already tagged          (only when skipAlreadyTaggedElements is true)
    It also needs an anchor and a known viewport to be placeable at all.
    """
    snap, settings = challenge.snapshot, challenge.settings
    tagged = already_tagged_ids(snap) if settings.skip_already_tagged_elements else set()
    targets = []
    for el in snap.elements:
        if el.source != "host":
            continue
        category = settings.categories.get(el.category_id)
        if category is None or not category.enabled:
            continue
        if el.id in tagged:
            continue
        viewport = snap.viewports.get(el.viewport_id)
        if el.anchor is None or viewport is None:
            continue
        targets.append(Target(el, viewport, category.tag_width, category.tag_height))
    return targets

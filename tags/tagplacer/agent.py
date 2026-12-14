"""LLM agent that places the tag for one element.

Python prepares the element description and pre-validated options; the model answers with
one place_tag call. If the call is rejected, the model sees why and tries again (max 3 times).

The model comes from LangChain's init_chat_model, so any supported provider works:
pass "provider:model", e.g. "openai:gpt-4.1", "anthropic:claude-opus-5-5",
"google_genai:gemini-2.5-pro", "ollama:llama3.1". The API key is read by the
provider's LangChain package from its usual environment variable
(OPENAI_API_KEY, ANTHROPIC_API_KEY, GOOGLE_API_KEY, ...).
"""

import json
import time
from dataclasses import dataclass

from langchain.chat_models import init_chat_model
from langchain_core.messages import HumanMessage, SystemMessage

from .board import Board
from .snapshot import Target
from .tools import make_place_tool

DEFAULT_MODEL = "openai:gpt-4.1-mini"

SYSTEM_PROMPT = """You place annotation tags on an engineering drawing (MEP plan exported from Revit).

Coordinates are sheet millimetres, X to the right, Y up. A tag is a rectangle of fixed
size; position = its lower-left corner. A leader is a line from the element's anchor to
the midpoint of one tag side.

You handle exactly one element per conversation. The user message gives the element
(target info) and options: valid placements already checked by code, lower score is better.

Hard rules are enforced by place_tag (it rejects anything invalid and tells you why):
the tag stays inside the element's viewport, never touches drawing geometry or other
tags, the leader starts on the anchor, ends at a tag side midpoint, stays in the
viewport and never crosses another leader or passes through another tag.

What you decide is readability:
- keep the tag close to its element
- avoid leaders crossing unrelated geometry when an alternative exists
- an angled leader with one bend and a short horizontal landing into a left/right side
  (route 'shoulder') reads best; avoid straight leaders
- line tags up with nearby_tags (same left or right edge, rows one tag height + 0.5 mm
  apart) so parallel runs get a tidy column in the same order as the elements
- untagged_neighbours will be tagged after you: keep the order of their anchors and
  leave them room, do not take the only free spot next to them

Answer with exactly one place_tag call: place_tag(option=n), or your own x, y, attach_side
when you can do better (e.g. aligning with nearby_tags). If it is rejected, fix it and call
again."""


@dataclass
class AgentOutcome:
    target_id: str
    placed: bool
    note: str
    llm_calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    seconds: float = 0.0


class TagAgent:
    def __init__(self, board: Board, model: str = DEFAULT_MODEL, max_attempts: int = 3):
        self.board = board
        self.max_attempts = max_attempts
        self.llm = init_chat_model(model, max_tokens=4000, timeout=120, max_retries=2)

    def place(self, target: Target) -> AgentOutcome:
        started = time.time()
        out = AgentOutcome(target.id, False, "")
        with self.board.lock:                                   # deterministic: info + valid options
            info = self.board.target_context(target)
            options = self.board.candidates(target, k=6)
        if not options:
            out.note = "no valid spot found near the element"
            return out

        place_tag = make_place_tool(self.board, target, options)
        llm = self.llm.bind_tools([place_tag])
        task = {"target_info": info, "options": [{"option": i, **o.summary()} for i, o in enumerate(options)]}
        messages = [SystemMessage(SYSTEM_PROMPT), HumanMessage(json.dumps(task, separators=(",", ":")))]
        try:
            for _ in range(self.max_attempts):
                reply = llm.invoke(messages)
                messages.append(reply)
                out.llm_calls += 1
                usage = reply.usage_metadata or {}
                out.input_tokens += int(usage.get("input_tokens", 0))
                out.output_tokens += int(usage.get("output_tokens", 0))
                if not reply.tool_calls:
                    out.note = reply.text().strip()[:300] or "model did not call place_tag"
                    break
                for call in reply.tool_calls:
                    messages.append(place_tag.invoke(call))     # ToolMessage with the check result
                if target.id in self.board.placements:
                    break
            else:
                out.note = f"rejected {self.max_attempts} times"
        except Exception as exc:  # API error etc.: report it and go on with the next element
            out.note = f"{type(exc).__name__}: {str(exc)[:200]}"

        out.placed = target.id in self.board.placements
        out.seconds = round(time.time() - started, 2)
        return out

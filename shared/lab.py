"""The run card and the trace, shared by the Python demos. shared/lab.ts is the same thing in TypeScript."""
import json, os, re, sys, time
from pathlib import Path

LINES = ["owner", "pass_mark", "stops_at", "may_do", "trace"]


def gateway():
    return os.environ["GATEWAY_BASE_URL"], os.environ["GATEWAY_API_KEY"], os.environ.get("GATEWAY_MODEL", "fast")


class Run:
    def __init__(self, file: str, number: str = "", second: str = ""):
        """`number` and `second` are set by second versions, e.g. Run(__file__, "07", "crewai")."""
        self.dir, self.second = Path(file).resolve().parent, second
        if second:
            self.dir = next(self.dir.parent.glob(f"{number}-*"))
        self.card = json.loads((self.dir / "run-card.json").read_text())
        blank = [k for k in LINES if not self.card.get(k, "").strip()]
        if blank:
            print(f"REFUSED: run card has no {', '.join(blank)}", file=sys.stderr)
            sys.exit(3)
        self.mode = "off" if sys.argv[1:2] == ["off"] else "on"  # "off" removes the pattern's control
        self.id = f"{self.card['trace']}-{int(time.time() * 1000):x}"
        self.events, self.model_calls = [], 0
        print(f"run {self.id} | control {self.mode} | owner: {self.card['owner']}", flush=True)

    def model(self, *_):
        self.model_calls += 1

    def say(self, who, text):
        t = re.sub(r"\s+", " ", text if isinstance(text, str) else json.dumps(text, default=str)).strip()
        self.events.append({"who": who, "text": t})
        print(f"[{self.id}] {who:<12} {t[:220] + '…' if len(t) > 220 else t}", flush=True)

    def finish(self, outcome, **facts):
        """The last line of every demo. `facts` are measured by code, never by a model."""
        self.say("OUTCOME", outcome)
        out = self.dir.parent / "runs"
        if not os.environ.get("LAB_NO_SAVE"):
            out.mkdir(exist_ok=True)
            (out / f"{self.dir.name[:2]}{'-' + self.second if self.second else ''}-{self.mode}.json").write_text(json.dumps(
                {"demo": self.dir.name, "second": self.second, "run_id": self.id, "mode": self.mode, "model": gateway()[2], "card": self.card,
                 "model_calls": self.model_calls, "outcome": outcome, "facts": facts, "events": self.events}, indent=1, ensure_ascii=False))
        print(json.dumps({"outcome": outcome, "model_calls": self.model_calls, **facts}, ensure_ascii=False))

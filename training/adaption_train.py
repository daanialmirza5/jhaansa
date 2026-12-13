"""Train Jhaansa's scam-check model with Adaption AutoScientist.

    python training/adaption_train.py models   # hosted models (for the live app) and trainable base models
    python training/adaption_train.py ping MODEL  # one test call to a hosted model
    python training/adaption_train.py train    # upload data/train.jsonl and start an AutoScientist run
    python training/adaption_train.py status   # show the run's progress and best win rate

The API key is read from ADAPTION_API_KEY, or from an adaption.env file next to
the repo (outside it, so it is never committed). Run state (ids only, no
secrets) is kept in training/run.json.
"""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

from adaption import Adaption

HERE = Path(__file__).parent
STATE = HERE / "run.json"
BASE_MODEL = os.environ.get("JHAANSA_BASE_MODEL", "Qwen/Qwen3.5-4B")


def client() -> Adaption:
    if not os.environ.get("ADAPTION_API_KEY"):
        for p in (HERE.parent.parent / "adaption.env", HERE.parent / ".env.local"):
            if p.exists():
                for line in p.read_text(encoding="utf-8").splitlines():
                    k, _, v = line.partition("=")
                    if k.strip() == "ADAPTION_API_KEY" and v.strip():
                        os.environ["ADAPTION_API_KEY"] = v.strip().strip('"')
                break
    if not os.environ.get("ADAPTION_API_KEY"):
        sys.exit("No ADAPTION_API_KEY found (env var or adaption.env).")
    return Adaption()


def load() -> dict:
    return json.loads(STATE.read_text()) if STATE.exists() else {}


def save(d: dict) -> None:
    STATE.write_text(json.dumps(d, indent=2))


def cmd_models() -> None:
    c = client()
    hosted = c.models.list(type="hosted")
    print("Hosted models (use one as ADAPTION_MODEL):")
    for m in getattr(hosted, "data", hosted):
        print(" ", getattr(m, "id", m), "|", getattr(m, "display_name", "") or "")
    print("\nAutoScientist base models:")
    for m in getattr(c.autoscientist.list_models(), "models", []):
        print(" ", m.id, "|", m.model_size, "|", ", ".join(m.methods or []))


def cmd_ping(model: str) -> None:
    c = client()
    t = time.time()
    r = c.chat.completions.create(model=model, max_tokens=60, messages=[{"role": "user", "content": "Reply with the single word: ready"}])
    print(f"{model}: {r.choices[0].message.content!r} in {time.time() - t:.1f}s")


def cmd_train() -> None:
    c = client()
    st = load()
    if not st.get("dataset_id"):
        ds = c.datasets.upload_file(
            HERE / "data" / "train.jsonl",
            name="jhaansa-scam-check-v1",
            processing_mode="raw",
            column_mapping={"prompt": "prompt", "completion": "completion"},
        )
        st["dataset_id"] = ds.dataset_id
        save(st)
        print("uploaded dataset", ds.dataset_id)
    while True:
        s = c.datasets.get_status(st["dataset_id"])
        status = getattr(s, "status", None)
        rows = getattr(s, "row_count", None)
        print("dataset status:", status, "rows:", rows)
        if status == "failed":
            sys.exit(f"dataset failed: {getattr(getattr(s, 'error_data', None), 'message', s)}")
        if rows:
            break
        time.sleep(10)
    if not st.get("run_id"):
        run = c.autoscientist.create(dataset_id=st["dataset_id"], model=BASE_MODEL, training_method="instruction", max_iterations=3)
        st.update(run_id=run.id, base_model=BASE_MODEL, started=time.strftime("%Y-%m-%d %H:%M"))
        save(st)
        print("started AutoScientist run", run.id, "on", BASE_MODEL)
    cmd_status()


def cmd_status() -> None:
    c = client()
    st = load()
    if not st.get("run_id"):
        sys.exit("no run yet; run `train` first")
    r = c.autoscientist.get(st["run_id"])
    keys = ["status", "model", "iterations_completed", "max_iterations", "best_win_rate", "target_win_rate", "download_available", "completed_at", "error"]
    info = {k: getattr(r, k, None) for k in keys}
    st["last_status"] = {k: (str(v) if v is not None else None) for k, v in info.items()}
    save(st)
    for k, v in info.items():
        print(f"{k:22} {v}")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
    {"models": cmd_models, "train": cmd_train, "status": cmd_status, "ping": lambda: cmd_ping(sys.argv[2])}[cmd]()

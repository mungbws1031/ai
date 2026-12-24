"""state.json 로드 / 원자적 저장."""
import json
import os
import tempfile


def default_state():
    return {"children": [], "router": {"type": "demo"},
            "pin_hash": None, "pin_salt": None, "tokens": [], "applied": {}}


def load_state(path):
    if not os.path.exists(path):
        return default_state()
    with open(path, encoding="utf-8") as f:
        state = json.load(f)
    for k, v in default_state().items():
        state.setdefault(k, v)
    return state


def save_state(path, state):
    folder = os.path.dirname(os.path.abspath(path))
    os.makedirs(folder, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=folder, prefix=".state-", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(state, f, ensure_ascii=False, indent=1)
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise

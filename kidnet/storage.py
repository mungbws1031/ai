"""state.json 로드 / 원자적 저장."""
import json
import os
import shutil
import tempfile


def default_state():
    return {"children": [], "router": {"type": "demo"},
            "pin_hash": None, "pin_salt": None, "tokens": [], "applied": {}}


def _read(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_state(path):
    bak = path + ".bak"
    if not os.path.exists(path) and not os.path.exists(bak):
        return default_state()
    try:
        state = _read(path)
    except (OSError, ValueError):
        # 정전 등으로 파일이 깨졌으면 직전 백업으로 (백업도 깨졌으면 오류를 그대로 보여 준다)
        state = _read(bak)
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
            f.flush()
            os.fsync(f.fileno())
        if os.path.exists(path):
            try:
                shutil.copyfile(path, path + ".bak")
            except OSError:
                pass
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise

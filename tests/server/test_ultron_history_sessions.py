"""Old conversations (history sessions) in the Nexus shared chat history."""

from __future__ import annotations

import json

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from ultron import phone_link
from ultron.core.paths import get_config_dir
from ultron.server import ultron_brain


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(phone_link, "KEY", tmp_path / "phone.key")
    monkeypatch.setenv("OPENJARVIS_HOME", str(tmp_path))
    app = FastAPI()
    app.include_router(ultron_brain.ultron_router)
    return TestClient(app, base_url="http://localhost")


def _entry(eid: str, role: str, text: str, ts: float, **extra):
    return {"id": eid, "role": role, "text": text, "ts": ts, **extra}


def test_post_groups_entries_by_session(client):
    r = client.post(
        "/v1/ultron/history",
        json={
            "entries": [
                _entry("a1", "user", "primeira pergunta", 100, session="s-1"),
                _entry("a2", "ultron", "primeira resposta", 101, session="s-1"),
                _entry("b1", "user", "outra conversa", 500, session="s-2"),
                _entry("b2", "ultron", "resposta dois", 501, session="s-2"),
            ]
        },
    )
    assert r.json()["added"] == 4

    sessions = client.get("/v1/ultron/history/sessions").json()["sessions"]
    assert [s["id"] for s in sessions] == ["s-2", "s-1"]
    assert sessions[0]["count"] == 2
    assert sessions[0]["preview"] == "outra conversa"
    assert sessions[0]["started_at"] == 500
    assert sessions[0]["updated_at"] == 501
    assert sessions[1]["preview"] == "primeira pergunta"

    detail = client.get("/v1/ultron/history/sessions/s-1").json()
    assert detail["id"] == "s-1"
    assert [e["text"] for e in detail["entries"]] == [
        "primeira pergunta",
        "primeira resposta",
    ]
    assert all(e["session"] == "s-1" for e in detail["entries"])


def test_legacy_entries_split_by_time_gap_and_can_continue(client):
    path = get_config_dir() / "ultron_history.jsonl"
    path.write_text(
        json.dumps(_entry("old-1", "user", "antiga", 0))
        + "\n"
        + json.dumps(_entry("old-2", "ultron", "resposta antiga", 60))
        + "\n"
        + json.dumps(_entry("old-3", "user", "depois de 2h", 60 + 3000))
        + "\n"
        + "not-json\n"
        + json.dumps(_entry("old-4", "ultron", "resposta depois", 60 + 3001))
        + "\n",
        encoding="utf-8",
    )
    sessions = client.get("/v1/ultron/history/sessions").json()["sessions"]
    assert len(sessions) == 2
    assert sessions[0]["preview"] == "depois de 2h"
    assert sessions[0]["count"] == 2
    oldest = sessions[1]
    assert oldest["preview"] == "antiga"
    assert oldest["count"] == 2

    # Continue the old session from the UI: new lines use its id and merge.
    r = client.post(
        "/v1/ultron/history",
        json={
            "entries": [
                _entry("new-1", "user", "continuando", 5000, session=oldest["id"]),
                _entry("new-2", "ultron", "claro", 5001, session=oldest["id"]),
            ]
        },
    )
    assert r.json()["added"] == 2
    detail = client.get(f"/v1/ultron/history/sessions/{oldest['id']}").json()
    assert [e["text"] for e in detail["entries"]] == [
        "antiga",
        "resposta antiga",
        "continuando",
        "claro",
    ]


def test_invalid_session_token_is_ignored(client):
    r = client.post(
        "/v1/ultron/history",
        json={"entries": [_entry("x1", "user", "oi", 10, session="bad/session id")]},
    )
    assert r.json()["added"] == 1
    entries = client.get("/v1/ultron/history").json()["entries"]
    assert len(entries) == 1
    assert "session" not in entries[0]


def test_delete_session_and_clear_all(client):
    client.post(
        "/v1/ultron/history",
        json={
            "entries": [
                _entry("a1", "user", "manter", 10, session="keep"),
                _entry("b1", "user", "apagar", 20, session="drop"),
                _entry("b2", "ultron", "apagada", 21, session="drop"),
            ]
        },
    )
    missing = client.delete("/v1/ultron/history/sessions/nope")
    assert missing.status_code == 404

    deleted = client.delete("/v1/ultron/history/sessions/drop")
    assert deleted.json() == {"deleted": 2}
    sessions = client.get("/v1/ultron/history/sessions").json()["sessions"]
    assert [s["id"] for s in sessions] == ["keep"]
    assert client.get("/v1/ultron/history/sessions/drop").status_code == 404

    cleared = client.delete("/v1/ultron/history")
    assert cleared.json() == {"deleted": 1}
    assert client.get("/v1/ultron/history").json()["entries"] == []
    assert client.get("/v1/ultron/history/sessions").json()["sessions"] == []


def test_history_sessions_need_paired_phone_off_pc(client):
    off_pc = {"origin": "http://tauri.localhost", "host": "pc.tail1234.ts.net"}
    assert client.get("/v1/ultron/history/sessions", headers=off_pc).status_code == 403
    assert client.delete("/v1/ultron/history", headers=off_pc).status_code == 403

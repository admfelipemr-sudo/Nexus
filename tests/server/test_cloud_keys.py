"""Tests for cloud provider key management (Nexus settings panel API)."""

from __future__ import annotations

import os
import stat

import pytest

fastapi = pytest.importorskip("fastapi")
from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from ultron.server import cloud_keys  # noqa: E402
from ultron.server.api_routes import include_all_routes  # noqa: E402

_TEST_KEYS = (*cloud_keys.ALLOWED_KEYS, "GOOGLE_API_KEY", "OPENAI_CODEX_API_KEY")


@pytest.fixture
def isolated_home(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENJARVIS_HOME", str(tmp_path))
    for name in _TEST_KEYS:
        monkeypatch.delenv(name, raising=False)
    return tmp_path


@pytest.fixture
def client(isolated_home):
    app = FastAPI()
    include_all_routes(app)
    return TestClient(app)


def _provider(providers: list[dict], key: str) -> dict:
    return next(p for p in providers if p["key"] == key)


def test_list_keys_starts_unconfigured(client):
    resp = client.get("/v1/cloud/keys")
    assert resp.status_code == 200
    providers = resp.json()["providers"]
    keys = {p["key"] for p in providers}
    assert {"OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY"} <= keys
    assert {"OPENROUTER_API_KEY", "DEEPSEEK_API_KEY", "MINIMAX_API_KEY"} <= keys
    assert all(p["configured"] is False for p in providers)
    assert all(p["hint"] == "" for p in providers)
    assert "gpt-4o" in _provider(providers, "OPENAI_API_KEY")["models"]


def test_save_key_persists_privately_and_returns_only_a_hint(
    client, isolated_home, monkeypatch
):
    secret = "sk-test-super-secret-1234"
    resp = client.put("/v1/cloud/keys/OPENAI_API_KEY", json={"value": f"  {secret}  "})
    assert resp.status_code == 200
    body = resp.json()
    assert secret not in resp.text
    openai = _provider(body["providers"], "OPENAI_API_KEY")
    assert openai["configured"] is True
    assert openai["hint"] == "…1234"
    assert body["reload"]["status"] == "skipped"
    assert os.environ["OPENAI_API_KEY"] == secret

    path = isolated_home / "cloud-keys.env"
    assert f'OPENAI_API_KEY="{secret}"' in path.read_text(encoding="utf-8")
    assert stat.S_IMODE(path.stat().st_mode) == 0o600

    # New requests see the persisted key, still never the full value.
    listed = client.get("/v1/cloud/keys")
    assert listed.status_code == 200
    assert secret not in listed.text
    assert _provider(listed.json()["providers"], "OPENAI_API_KEY")["configured"] is True


def test_save_preserves_comments_and_other_keys(client, isolated_home):
    path = isolated_home / "cloud-keys.env"
    path.write_text(
        '# minhas chaves\nOPENAI_API_KEY="sk-old-000000"\nTAVILY_API_KEY=tvly-keep\n',
        encoding="utf-8",
    )
    resp = client.put("/v1/cloud/keys/OPENAI_API_KEY", json={"value": "sk-new-999999"})
    assert resp.status_code == 200
    content = path.read_text(encoding="utf-8")
    assert "# minhas chaves" in content
    assert "TAVILY_API_KEY=tvly-keep" in content
    assert content.count("OPENAI_API_KEY") == 1
    assert 'OPENAI_API_KEY="sk-new-999999"' in content


def test_delete_removes_key_and_keeps_other_entries(client, isolated_home):
    path = isolated_home / "cloud-keys.env"
    path.write_text(
        '# keep\nOPENAI_API_KEY="sk-delete-123456"\n'
        "ANTHROPIC_API_KEY='sk-ant-keep-1234'\n",
        encoding="utf-8",
    )
    os.environ["OPENAI_API_KEY"] = "sk-delete-123456"

    resp = client.delete("/v1/cloud/keys/OPENAI_API_KEY")
    assert resp.status_code == 200
    body = resp.json()
    assert body["deleted"] is True
    assert "OPENAI_API_KEY" not in os.environ
    content = path.read_text(encoding="utf-8")
    assert "OPENAI_API_KEY" not in content
    assert "# keep" in content
    assert "ANTHROPIC_API_KEY='sk-ant-keep-1234'" in content
    assert _provider(body["providers"], "OPENAI_API_KEY")["configured"] is False
    assert _provider(body["providers"], "ANTHROPIC_API_KEY")["configured"] is True


def test_google_alias_counts_as_configured(client, isolated_home, monkeypatch):
    monkeypatch.setenv("GOOGLE_API_KEY", "AIza-alias-9876")
    providers = client.get("/v1/cloud/keys").json()["providers"]
    google = _provider(providers, "GEMINI_API_KEY")
    assert google["configured"] is True
    assert google["hint"] == "…9876"


@pytest.mark.parametrize(
    "value",
    ["", "   ", "bad value with space", "two\nlines", 'has"quote', "back\\slash"],
)
def test_invalid_values_are_rejected_without_touching_the_file(
    client, isolated_home, value
):
    resp = client.put("/v1/cloud/keys/OPENAI_API_KEY", json={"value": value})
    assert resp.status_code == 400
    assert not (isolated_home / "cloud-keys.env").exists()
    assert "OPENAI_API_KEY" not in os.environ


def test_unknown_provider_key_is_rejected(client):
    resp = client.put("/v1/cloud/keys/NOPE_API_KEY", json={"value": "x"})
    assert resp.status_code == 404
    resp = client.delete("/v1/cloud/keys/NOPE_API_KEY")
    assert resp.status_code == 404


def test_load_keys_into_env_reads_file_once(isolated_home, monkeypatch):
    path = isolated_home / "cloud-keys.env"
    path.write_text('# comment\nDEEPSEEK_API_KEY="sk-ds-12345678"\n', encoding="utf-8")
    cloud_keys.load_keys_into_env()
    assert os.environ["DEEPSEEK_API_KEY"] == "sk-ds-12345678"

    # Existing process env wins over the file.
    monkeypatch.setenv("DEEPSEEK_API_KEY", "sk-env-wins")
    cloud_keys.load_keys_into_env()
    assert os.environ["DEEPSEEK_API_KEY"] == "sk-env-wins"


class _FakeEngine:
    def __init__(self, models: list[str], healthy: bool = True) -> None:
        self._models = models
        self._healthy = healthy
        self.closed = False

    def list_models(self) -> list[str]:
        return list(self._models)

    def health(self) -> bool:
        return self._healthy

    def close(self) -> None:
        self.closed = True


def test_key_save_and_delete_reload_cloud_engine(client, monkeypatch):
    from ultron.engine.multi import MultiEngine

    local = _FakeEngine(["qwen2.5-coder:3b"])
    client.app.state.engine = MultiEngine([("ollama", local)])
    client.app.state.engine_name = "multi"

    cloud1 = _FakeEngine(["gpt-4o"])
    monkeypatch.setattr("ultron.engine.cloud.CloudEngine", lambda: cloud1)
    saved = client.put("/v1/cloud/keys/OPENAI_API_KEY", json={"value": "sk-1234"})
    assert saved.status_code == 200
    assert saved.json()["reload"]["status"] == "ok"
    engine = client.app.state.engine
    assert dict(engine._engines)["cloud"] is cloud1
    assert "gpt-4o" in engine.list_models()

    # Saving again swaps the cloud engine and closes the replaced one.
    cloud2 = _FakeEngine(["gpt-4o"])
    monkeypatch.setattr("ultron.engine.cloud.CloudEngine", lambda: cloud2)
    again = client.put("/v1/cloud/keys/OPENAI_API_KEY", json={"value": "sk-5678"})
    assert again.status_code == 200
    assert dict(engine._engines)["cloud"] is cloud2
    assert cloud1.closed is True

    # Deleting the last key removes the stale cloud engine and closes it.
    monkeypatch.setattr(
        "ultron.engine.cloud.CloudEngine", lambda: _FakeEngine([], healthy=False)
    )
    deleted = client.delete("/v1/cloud/keys/OPENAI_API_KEY")
    assert deleted.status_code == 200
    assert deleted.json()["reload"]["status"] == "no_cloud"
    assert "cloud" not in dict(engine._engines)
    assert engine.list_models() == ["qwen2.5-coder:3b"]
    assert cloud2.closed is True

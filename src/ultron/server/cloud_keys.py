"""Cloud provider API keys for the Nexus settings panel.

Keys live in ``~/.openjarvis/cloud-keys.env`` (owner-only permissions) and are
mirrored into ``os.environ`` so the cloud engines see them immediately. The
API only exposes whether a key is configured and a short hint (last 4 chars),
never the full value.
"""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

from ultron.core.paths import get_config_dir
from ultron.security.file_utils import secure_write_text

_ENV_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")

# (id, label, env key, placeholder, models constant in ultron.engine.cloud)
_PROVIDER_SPECS: tuple[tuple[str, str, str, str, str], ...] = (
    ("openai", "OpenAI", "OPENAI_API_KEY", "sk-...", "_OPENAI_MODELS"),
    (
        "anthropic",
        "Anthropic (Claude)",
        "ANTHROPIC_API_KEY",
        "sk-ant-...",
        "_ANTHROPIC_MODELS",
    ),
    ("google", "Google (Gemini)", "GEMINI_API_KEY", "AIza...", "_GOOGLE_MODELS"),
    (
        "openrouter",
        "OpenRouter",
        "OPENROUTER_API_KEY",
        "sk-or-...",
        "_OPENROUTER_POPULAR",
    ),
    ("deepseek", "DeepSeek", "DEEPSEEK_API_KEY", "sk-...", "_DEEPSEEK_MODELS"),
    ("minimax", "MiniMax", "MINIMAX_API_KEY", "chave MiniMax", "_MINIMAX_MODELS"),
    (
        "atlascloud",
        "Atlas Cloud",
        "ATLASCLOUD_API_KEY",
        "chave Atlas Cloud",
        "_ATLASCLOUD_POPULAR",
    ),
)

ALLOWED_KEYS = frozenset(spec[2] for spec in _PROVIDER_SPECS)


class CloudKeyError(ValueError):
    """Invalid key operation, carrying the HTTP status the API should return."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


def keys_file() -> Path:
    """Return the cloud-keys.env path under the active Ultron home."""
    return get_config_dir() / "cloud-keys.env"


def _parse_env_line(raw: str) -> tuple[str, str] | None:
    line = raw.strip()
    if not line or line.startswith("#") or "=" not in line:
        return None
    name, value = line.split("=", 1)
    name = name.strip()
    if not _ENV_NAME.match(name):
        return None
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        value = value[1:-1]
    return name, value


def _read_file_entries() -> list[tuple[str, str]]:
    path = keys_file()
    try:
        text = path.read_text(encoding="utf-8")
    except (FileNotFoundError, OSError):
        return []
    entries: list[tuple[str, str]] = []
    for raw in text.splitlines():
        parsed = _parse_env_line(raw)
        if parsed is not None:
            entries.append(parsed)
    return entries


def load_keys_into_env() -> None:
    """Mirror cloud-keys.env into os.environ at server startup.

    Existing process environment variables win (setdefault semantics), so an
    explicitly exported key can still override the file.
    """
    for name, value in _read_file_entries():
        if value and name not in os.environ:
            os.environ[name] = value


def effective_keys() -> dict[str, str]:
    """Keys available right now: file values overridden by process env."""
    keys = {name: value for name, value in _read_file_entries()}
    for name in (*ALLOWED_KEYS, "GOOGLE_API_KEY", "OPENAI_CODEX_API_KEY"):
        value = os.environ.get(name)
        if value:
            keys[name] = value
    return keys


def _models_for(constant_name: str) -> list[str]:
    try:
        from ultron.engine import cloud as cloud_engine

        return list(getattr(cloud_engine, constant_name, None) or [])
    except Exception:
        return []


def provider_statuses() -> list[dict[str, Any]]:
    """Provider catalog with configured status, hint and selectable models."""
    keys = effective_keys()
    out: list[dict[str, Any]] = []
    for pid, label, key, placeholder, models_const in _PROVIDER_SPECS:
        value = keys.get(key, "")
        if pid == "google" and not value:
            value = keys.get("GOOGLE_API_KEY", "")
        configured = bool(value)
        if not configured:
            hint = ""
        elif len(value) >= 8:
            hint = f"…{value[-4:]}"
        else:
            hint = "••••"
        out.append(
            {
                "id": pid,
                "label": label,
                "key": key,
                "placeholder": placeholder,
                "configured": configured,
                "hint": hint,
                "models": _models_for(models_const),
            }
        )
    return out


def has_configured_provider() -> bool:
    return any(item["configured"] for item in provider_statuses())


def _validate_key_name(key_name: str) -> None:
    if key_name not in ALLOWED_KEYS:
        raise CloudKeyError(f"Provedor desconhecido: {key_name}", status_code=404)


def _validate_value(value: str) -> str:
    cleaned = (value or "").strip()
    if not cleaned:
        raise CloudKeyError("Informe a chave de API.")
    if len(cleaned) > 8192:
        raise CloudKeyError("Chave longa demais.")
    bad = any(
        char.isspace() or ord(char) < 32 or ord(char) == 127 or char in "\"'\\"
        for char in cleaned
    )
    if bad:
        raise CloudKeyError(
            "A chave contém caracteres inválidos (espaços, quebras de linha ou aspas)."
        )
    return cleaned


def save_key(key_name: str, value: str) -> None:
    """Persist one provider key to cloud-keys.env and os.environ."""
    _validate_key_name(key_name)
    cleaned = _validate_value(value)
    path = keys_file()
    try:
        lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    except OSError as exc:
        raise CloudKeyError(f"Não foi possível ler {path}: {exc}", status_code=500)
    out: list[str] = []
    replaced = False
    for line in lines:
        parsed = _parse_env_line(line)
        if parsed and parsed[0] == key_name:
            if not replaced:
                out.append(f'{key_name}="{cleaned}"')
                replaced = True
            continue
        out.append(line)
    if not replaced:
        out.append(f'{key_name}="{cleaned}"')
    try:
        secure_write_text(path, "\n".join(out) + "\n")
    except OSError as exc:
        raise CloudKeyError(f"Não foi possível salvar {path}: {exc}", status_code=500)
    os.environ[key_name] = cleaned


def delete_key(key_name: str) -> bool:
    """Remove one provider key from cloud-keys.env and os.environ.

    Returns True when a key existed in the file or in the process env.
    """
    _validate_key_name(key_name)
    path = keys_file()
    try:
        lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    except OSError as exc:
        raise CloudKeyError(f"Não foi possível ler {path}: {exc}", status_code=500)
    out: list[str] = []
    removed_file = False
    for line in lines:
        parsed = _parse_env_line(line)
        if parsed and parsed[0] == key_name:
            removed_file = True
            continue
        out.append(line)
    if removed_file:
        content = "\n".join(out)
        if content:
            content += "\n"
        try:
            secure_write_text(path, content)
        except OSError as exc:
            raise CloudKeyError(
                f"Não foi possível salvar {path}: {exc}", status_code=500
            )
    removed_env = os.environ.pop(key_name, None) is not None
    return removed_file or removed_env

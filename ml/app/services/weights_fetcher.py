import re
import time
from pathlib import Path

import httpx

from app.config import (
    NCF_ID_MAPPING_PATH,
    NCF_WEIGHTS_BUCKET,
    NCF_WEIGHTS_PATH,
    SUPABASE_SERVICE_KEY,
    SUPABASE_URL,
)

# Weights + their id mapping are generated together by the same training run (the mapping
# is the user/item index the weights were trained against), so they're always fetched as a
# pair from the same bucket rather than one committed to git and one fetched.
_REMOTE_OBJECTS = {
    NCF_WEIGHTS_PATH: "ncf.pt",
    NCF_ID_MAPPING_PATH: "id_mappings.json",
}


# The weekly retraining (.github/workflows/retrain-ncf.yml) uploads each model under its own version and
# then points this file at it, so the weights and their mapping can never be from different runs.
_CURRENT_VERSION_OBJECT = "current.json"
_VERSION_PATTERN = re.compile(r"[0-9A-Za-z-]{1,64}")
# Short, because a scoring request waits for it.
_VERSION_TIMEOUT_SECONDS = 3
_DOWNLOAD_TIMEOUT_SECONDS = 10


def _get_object(name: str, timeout: float) -> httpx.Response:
    return httpx.get(
        f"{SUPABASE_URL}/storage/v1/object/{NCF_WEIGHTS_BUCKET}/{name}",
        headers={"Authorization": f"Bearer {SUPABASE_SERVICE_KEY}"},
        timeout=timeout,
    )


def fetch_published_version() -> str | None:
    """The version of the model to use, or None when none was ever published."""
    if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
        return None
    # The timestamp keeps a cached copy of the old pointer from being served.
    response = _get_object(f"{_CURRENT_VERSION_OBJECT}?t={int(time.time())}", _VERSION_TIMEOUT_SECONDS)
    # Storage answers 400, not 404, for an object that isn't there.
    if response.status_code in (400, 404):
        return None
    response.raise_for_status()
    version = str(response.json()["version"])
    if not _VERSION_PATTERN.fullmatch(version):
        raise ValueError("The published NCF version is malformed")
    return version


def fetch_published_model(version: str) -> tuple[bytes, bytes]:
    """The weights and id mapping of one version."""
    weights = _get_object(f"versions/{version}/ncf.pt", _DOWNLOAD_TIMEOUT_SECONDS)
    mappings = _get_object(f"versions/{version}/id_mappings.json", _DOWNLOAD_TIMEOUT_SECONDS)
    weights.raise_for_status()
    mappings.raise_for_status()
    return weights.content, mappings.content


def fetch_ncf_weights() -> None:
    if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
        return

    for local_path, object_name in _REMOTE_OBJECTS.items():
        destination = Path(local_path)
        if destination.exists():
            continue

        url = f"{SUPABASE_URL}/storage/v1/object/{NCF_WEIGHTS_BUCKET}/{object_name}"
        headers = {"Authorization": f"Bearer {SUPABASE_SERVICE_KEY}"}
        response = httpx.get(url, headers=headers, timeout=30)
        # A failed fetch is not fatal — ncf_service.py already falls back to a neutral
        # cold-start score when the weights file is absent.
        if response.status_code != 200:
            continue

        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(response.content)

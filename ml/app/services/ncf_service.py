import io
import json
import logging
import threading
import time
from pathlib import Path

import torch

from app.config import NCF_ID_MAPPING_PATH, NCF_WEIGHTS_PATH
from app.models.ncf import NeuMF
from app.services.weights_fetcher import fetch_published_model, fetch_published_version


class LoadedNCF:
    def __init__(self, model: NeuMF, user_index: dict[str, int], item_index: dict[str, int]):
        self.model = model
        self.user_index = user_index
        self.item_index = item_index


logger = logging.getLogger(__name__)

# How often a request looks for a newly published model. scripts/ncf/constants.ts in apps/server waits
# longer than this before it clears the cached scores.
MODEL_CHECK_INTERVAL_SECONDS = 5 * 60

_loaded: LoadedNCF | None = None
_loaded_version: str | None = None
_next_check_at: float | None = None
_load_lock = threading.Lock()
_inference_lock = threading.Lock()


def _build(weights: bytes, mapping: bytes) -> LoadedNCF:
    mappings = json.loads(mapping)
    model = NeuMF(
        num_users=mappings["numUsers"],
        num_items=mappings["numItems"],
        embedding_dim=mappings["embeddingDim"],
        mlp_layer_sizes=tuple(mappings["mlpLayerSizes"]),
    )
    model.load_state_dict(torch.load(io.BytesIO(weights), map_location="cpu", weights_only=True))
    model.eval()
    return LoadedNCF(model=model, user_index=mappings["userIndex"], item_index=mappings["itemIndex"])


def _load_published() -> None:
    global _loaded, _loaded_version
    try:
        version = fetch_published_version()
        if version is None or version == _loaded_version:
            return
        _loaded = _build(*fetch_published_model(version))
        _loaded_version = version
        logger.info("Loaded NCF model version %s", version)
    except Exception:
        # The model in use stays, and the next check tries again.
        logger.warning("Could not load the published NCF model", exc_info=True)


def _load_from_disk() -> None:
    global _loaded
    weights_path = Path(NCF_WEIGHTS_PATH)
    mapping_path = Path(NCF_ID_MAPPING_PATH)
    if weights_path.exists() and mapping_path.exists():
        _loaded = _build(weights_path.read_bytes(), mapping_path.read_bytes())


def load_model() -> LoadedNCF | None:
    """The newest published model. Checked from inside a request, not on a timer: Cloud Run gives the
    service no CPU between requests."""
    global _next_check_at
    now = time.monotonic()
    if _next_check_at is not None and now < _next_check_at:
        return _loaded
    # Only the first load makes other requests wait. While a newer model is fetched they keep using
    # the one in memory.
    if not _load_lock.acquire(blocking=_next_check_at is None):
        return _loaded
    try:
        if _next_check_at is None or now >= _next_check_at:
            _load_published()
            if _loaded is None:
                _load_from_disk()
            _next_check_at = time.monotonic() + MODEL_CHECK_INTERVAL_SECONDS
        return _loaded
    finally:
        _load_lock.release()


def predict_known_collaborative_scores(user_id: str, job_ids: list[str]) -> dict[str, float]:
    """The model's score for each job it was trained on, for this user. Jobs (or a user) the model
    has never seen are left out: they have no collaborative score, and a made-up neutral one would
    drag a good match down more and more as the user becomes more active."""
    loaded = load_model()
    if loaded is None or user_id not in loaded.user_index:
        return {}

    known_job_ids = [job_id for job_id in job_ids if job_id in loaded.item_index]
    if not known_job_ids:
        return {}

    user_idx = torch.tensor([loaded.user_index[user_id]] * len(known_job_ids))
    item_idx = torch.tensor([loaded.item_index[job_id] for job_id in known_job_ids])
    with _inference_lock, torch.no_grad():
        scores = loaded.model(user_idx, item_idx).tolist()

    return dict(zip(known_job_ids, scores))

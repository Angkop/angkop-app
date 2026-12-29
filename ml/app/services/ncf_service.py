import json
import threading
from pathlib import Path

import torch

from app.config import NCF_ID_MAPPING_PATH, NCF_WEIGHTS_PATH
from app.models.ncf import NeuMF


class LoadedNCF:
    def __init__(self, model: NeuMF, user_index: dict[str, int], item_index: dict[str, int]):
        self.model = model
        self.user_index = user_index
        self.item_index = item_index


_loaded: LoadedNCF | None = None
_load_attempted = False
_load_lock = threading.Lock()
_inference_lock = threading.Lock()


def _load() -> LoadedNCF | None:
    # Same thundering-herd concern as app/services/embedder.py: concurrent requests on a
    # cold cache would otherwise each independently read and construct the model.
    global _loaded, _load_attempted
    if _load_attempted:
        return _loaded

    with _load_lock:
        if _load_attempted:
            return _loaded

        weights_path = Path(NCF_WEIGHTS_PATH)
        mapping_path = Path(NCF_ID_MAPPING_PATH)
        if weights_path.exists() and mapping_path.exists():
            mappings = json.loads(mapping_path.read_text())
            model = NeuMF(
                num_users=mappings["numUsers"],
                num_items=mappings["numItems"],
                embedding_dim=mappings["embeddingDim"],
                mlp_layer_sizes=tuple(mappings["mlpLayerSizes"]),
            )
            model.load_state_dict(torch.load(weights_path, map_location="cpu"))
            model.eval()
            _loaded = LoadedNCF(model=model, user_index=mappings["userIndex"], item_index=mappings["itemIndex"])

        _load_attempted = True
        return _loaded


def predict_known_collaborative_scores(user_id: str, job_ids: list[str]) -> dict[str, float]:
    """The model's score for each job it was trained on, for this user. Jobs (or a user) the model
    has never seen are left out: they have no collaborative score, and a made-up neutral one would
    drag a good match down more and more as the user becomes more active."""
    loaded = _load()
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

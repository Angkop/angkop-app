from app.services.embedder import cosine_similarity, embed_texts


def best_similarities(user_skills: list[str], required_skills: list[str]) -> list[float]:
    """For each required skill, how close the user's closest skill is in meaning."""
    if not required_skills:
        return []

    required_embeddings = embed_texts(required_skills)
    user_embeddings = embed_texts(user_skills) if user_skills else []

    similarities: list[float] = []
    for required_embedding in required_embeddings:
        best_similarity = 0.0
        for user_embedding in user_embeddings:
            best_similarity = max(best_similarity, cosine_similarity(required_embedding, user_embedding))
        similarities.append(best_similarity)
    return similarities

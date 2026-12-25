from app.services.embedder import cosine_similarity, embed_texts


def best_matches(user_skills: list[str], required_skills: list[str]) -> list[tuple[float, str | None]]:
    """For each required skill, how close the user's closest skill is in meaning, and which
    skill that is (None when the user has no skills)."""
    if not required_skills:
        return []

    required_embeddings = embed_texts(required_skills)
    user_embeddings = embed_texts(user_skills) if user_skills else []

    matches: list[tuple[float, str | None]] = []
    for required_embedding in required_embeddings:
        best_similarity = 0.0
        best_skill: str | None = None
        for user_skill, user_embedding in zip(user_skills, user_embeddings):
            similarity = cosine_similarity(required_embedding, user_embedding)
            if best_skill is None or similarity > best_similarity:
                best_similarity = similarity
                best_skill = user_skill
        matches.append((max(best_similarity, 0.0), best_skill))
    return matches


def best_similarities(user_skills: list[str], required_skills: list[str]) -> list[float]:
    """For each required skill, how close the user's closest skill is in meaning."""
    return [similarity for similarity, _ in best_matches(user_skills, required_skills)]

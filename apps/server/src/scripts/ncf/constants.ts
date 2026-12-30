// Where the ML service looks for its model (ml/app/services/weights_fetcher.py).
export const NCF_WEIGHTS_BUCKET = process.env.NCF_WEIGHTS_BUCKET || 'ml-weights'

// The ML service looks for a new model at most every 5 minutes (MODEL_CHECK_INTERVAL_SECONDS in
// ml/app/services/ncf_service.py). Cached scores are cleared after that, or the old model's scores
// would be cached again for another day.
export const NCF_RELOAD_WAIT_MS = 6 * 60 * 1000

// The quality check needs every live job's semantic score for each user it tests, so the file is
// capped at the most active users once there are many.
export const NCF_MAX_SCORED_USERS = 200

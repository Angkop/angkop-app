// The dashboard groups matches by what to do with them, not by score band. Weak matches never
// reach the dashboard (the server drops anything under MATCH_SCORE_THRESHOLDS.MINIMUM).
export const MATCH_LANES = {
  strong: {
    ruleClassName: 'border-match-strong'
  },
  partial: {
    ruleClassName: 'border-match-partial'
  }
} as const

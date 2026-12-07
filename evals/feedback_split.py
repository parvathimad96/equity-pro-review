"""Fixed split of feedback cases into practice ("dev") and held-out ("holdout") sets.

The split is decided by a hash of the case id, never by a person, so hard cases cannot be quietly moved out of
the held-out set. About 30% of cases are held out. Practice cases may be read and used while changing the prompt;
held-out cases are only run by the regression gate, which is how we tell a real fix from overfitting.
"""
import hashlib

HOLDOUT_SHARE = 0.3


def split_for(case_id: str) -> str:
    bucket = int(hashlib.sha256(case_id.encode()).hexdigest()[:8], 16) % 100
    return "holdout" if bucket < HOLDOUT_SHARE * 100 else "dev"

"""Turn user feedback into eval cases, with a person in the loop.

Step 1, draft:   python feedback_triage.py ../.data/feedback/joined-<time>.jsonl
    Writes ../.data/feedback/drafts-<time>.jsonl: one draft case per answer that got a thumbs-down or a comment.
    Drafts hold the real conversation, so they stay in .data/ (git-ignored).

Step 2, edit by hand (in the drafts file):
    - Replace every real number, name and company with made-up ones (repo rule 5: never commit real data).
    - Write what a good answer must do: expect_tools, expect_figures (from `npm run calc`, never mental math),
      expect_text / forbid_text, expect_behavior, notes.
    - Delete the fields that hold the original answer, then set "status": "ready" and "synthetic": true.

Step 3, add:     python feedback_triage.py --add ../.data/feedback/drafts-<time>.jsonl
    Validates each ready case and appends it to cases/feedback-dev.jsonl or cases/feedback-holdout.jsonl.
    The split is fixed by the case id (feedback_split.py), so nobody chooses which cases are held out.
"""
import argparse, json, sys
from datetime import datetime
from pathlib import Path

from feedback_split import split_for

HERE = Path(__file__).parent
CALCULATORS = {"iso_exercise", "nso_exercise", "sale_tax", "equity_scenarios", "qsbs_check", "exercise_deadline"}
REAL_DATA_FIELDS = ("answer_that_was_rated", "user_feedback", "source_trace", "prompt_version_seen")
EXPECTATIONS = ("expect_tools", "expect_figures", "expect_text", "forbid_text", "expect_behavior", "max_visible_words")
VALID_BEHAVIORS = {None, "ask", "abstain", "no_directive"}


def guess_category(row):
    tools = set(row.get("tools") or [])
    if "web_search" in tools:
        return "freshness"
    if tools & CALCULATORS:
        return "math"
    return "ask_for_info" if (row.get("question") or "").strip().endswith("?") and not row.get("history") else "communication"


def draft(row):
    case_id = f"fb-{row['trace_id'][:8]}"
    return {
        "id": case_id,
        "split": split_for(case_id),
        "status": "draft",
        "synthetic": False,
        "category": guess_category(row),
        "history": row.get("history") or [],
        "question": row.get("question") or "",
        "profile": row.get("profile"),
        "expect_tools": [], "expect_figures": [], "expect_text": [], "forbid_text": [], "expect_behavior": None,
        "notes": "",
        # Context for the person writing the case. Remove before adding (they hold real data).
        "user_feedback": {"rating": row.get("rating"), "comments": row.get("comments")},
        "answer_that_was_rated": row.get("answer"),
        "source_trace": row["trace_id"],
        "prompt_version_seen": row.get("prompt_version"),
    }


def existing_ids():
    ids = set()
    for f in (HERE / "cases").glob("*.jsonl"):
        ids |= {json.loads(l)["id"] for l in f.read_text().splitlines() if l.strip()}
    return ids


def validate(case, known_ids):
    """Return a list of problems; empty means the case can be added."""
    p = []
    if case.get("status") != "ready":
        p.append("status is not 'ready'")
    if case.get("synthetic") is not True:
        p.append("synthetic is not true (replace real numbers, names and companies first)")
    for f in REAL_DATA_FIELDS:
        if f in case:
            p.append(f"remove field '{f}' (it holds real data)")
    if not any(case.get(f) for f in EXPECTATIONS):
        p.append("no expectation set (expect_tools, expect_figures, expect_text, forbid_text, expect_behavior)")
    if case.get("expect_behavior") not in VALID_BEHAVIORS:
        p.append(f"expect_behavior must be one of {sorted(b for b in VALID_BEHAVIORS if b)}")
    if not (case.get("question") or "").strip():
        p.append("question is empty")
    if not case.get("notes"):
        p.append("notes are empty (say what a good answer looks like)")
    if case.get("split") != split_for(case["id"]):
        p.append(f"split must be '{split_for(case['id'])}' for this id; it is fixed by the id, not chosen")
    if case["id"] in known_ids:
        p.append("id already exists in cases/")
    return p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("joined", nargs="?", help="joined feedback file from `npm run feedback:pull`")
    ap.add_argument("--add", help="drafts file to validate and add to cases/")
    ap.add_argument("--include-positive", action="store_true", help="also draft cases from thumbs-up answers with comments")
    a = ap.parse_args()

    if a.add:
        known = existing_ids()
        drafts = [json.loads(l) for l in Path(a.add).read_text().splitlines() if l.strip()]
        added, skipped = {"dev": 0, "holdout": 0}, 0
        for c in drafts:
            if c.get("status") == "draft":
                skipped += 1
                continue
            problems = validate(c, known)
            if problems:
                print(f"✗ {c['id']}: " + "; ".join(problems))
                continue
            target = HERE / "cases" / f"feedback-{c['split']}.jsonl"
            with target.open("a") as fh:
                fh.write(json.dumps({k: v for k, v in c.items() if k not in ("status", "split")}) + "\n")
            known.add(c["id"])
            added[c["split"]] += 1
            print(f"✓ {c['id']} → {target.name}")
        print(f"Added {added['dev']} practice and {added['holdout']} held-out cases; {skipped} drafts still to edit.")
        return

    if not a.joined:
        ap.error("give a joined feedback file, or --add a drafts file")
    rows = [json.loads(l) for l in Path(a.joined).read_text().splitlines() if l.strip()]
    known = existing_ids()
    picked = [r for r in rows if r.get("trace_found") and (r.get("rating") == "down" or (r.get("comments") and (a.include_positive or r.get("rating") != "up")))]
    drafts = [draft(r) for r in picked if f"fb-{r['trace_id'][:8]}" not in known]
    out = Path(a.joined).with_name(f"drafts-{datetime.now().strftime('%Y%m%d-%H%M')}.jsonl")
    out.write_text("".join(json.dumps(d) + "\n" for d in drafts))
    held = sum(d["split"] == "holdout" for d in drafts)
    print(f"{len(rows)} rated answers → {len(drafts)} drafts ({held} will be held out). Saved {out}")
    print("Edit each draft (see the top of this file), then run: python feedback_triage.py --add " + str(out))


if __name__ == "__main__":
    sys.exit(main())

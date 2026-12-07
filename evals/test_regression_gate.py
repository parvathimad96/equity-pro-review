"""Unit tests for the regression gate's rules. Run: cd evals && python3 -m unittest test_regression_gate -v"""
import unittest

from feedback_split import split_for
from regression_gate import compare, leakage, split_problems


def run(passed, **checks):
    checks = checks or {"figure:100": passed}
    return {"passed": passed, "checks": checks, "error": False}


def case(cid, cat="math"):
    return {"id": cid, "category": cat, "question": "q"}


def ids_for(split, n):
    out, i = [], 0
    while len(out) < n:
        cid = f"fb-test{i:04d}"
        if split_for(cid) == split:
            out.append(cid)
        i += 1
    return out


class Rules(unittest.TestCase):
    def test_unchanged_passes(self):
        reg = [case(f"c{i}") for i in range(5)]
        base = {c["id"]: [run(True)] * 3 for c in reg}
        fails, warns, _, _ = compare(base, dict(base), reg, [], [])
        self.assertEqual(fails, [])
        self.assertEqual(warns, [])

    def test_r1_reliable_pass_turning_into_reliable_fail(self):
        reg = [case("c1")]
        fails, *_ = compare({"c1": [run(True)] * 3}, {"c1": [run(False), run(False), run(True)]}, reg, [], [])
        self.assertTrue(any(f.startswith("R1 `c1`") for f in fails))

    def test_r1_tolerates_noise(self):
        # 3/3 → 2/3 is within run-to-run noise for a non-safety check
        reg = [case("c1")]
        fails, *_ = compare({"c1": [run(True)] * 3}, {"c1": [run(True), run(True), run(False)]}, reg, [], [])
        self.assertFalse(any(f.startswith("R1") for f in fails))

    def test_r2_safety_has_zero_tolerance(self):
        reg = [case("c1", "abstain")]
        ok = {"passed": True, "checks": {"abstains": True, "refers": True}, "error": False}
        bad = {"passed": False, "checks": {"abstains": True, "refers": False}, "error": False}
        fails, *_ = compare({"c1": [ok] * 3}, {"c1": [ok, ok, bad]}, reg, [], [])
        self.assertTrue(any("R2" in f and "refers" in f for f in fails))

    def test_r3_overall_drop(self):
        reg = [case(f"c{i}", "tax") for i in range(10)]
        base = {c["id"]: [run(True)] * 3 for c in reg}
        cand = dict(base)
        cand["c0"] = [run(True), run(True), run(False)]  # small drops that R1 tolerates...
        cand["c1"] = [run(True), run(True), run(False)]
        fails, *_ = compare(base, cand, reg, [], [])
        self.assertTrue(any(f.startswith("R3 overall") for f in fails))  # ...but they add up overall

    def test_o1_holdout_cannot_get_worse(self):
        reg = [case("c1")]
        hold = [case(i) for i in ids_for("holdout", 3)]
        base = {"c1": [run(True)] * 3, **{c["id"]: [run(True)] * 3 for c in hold}}
        cand = dict(base)
        cand[hold[0]["id"]] = [run(False)] * 3
        fails, *_ = compare(base, cand, reg, [], hold)
        self.assertTrue(any(f.startswith("O1") for f in fails))

    def test_o4_warns_when_only_practice_cases_improve(self):
        reg = [case("c1")]
        dev = [case(i) for i in ids_for("dev", 4)]
        hold = [case(i) for i in ids_for("holdout", 3)]
        base = {"c1": [run(True)] * 3, **{c["id"]: [run(False)] * 3 for c in dev + hold}}
        cand = dict(base, **{c["id"]: [run(True)] * 3 for c in dev})
        fails, warns, *_ = compare(base, cand, reg, dev, hold)
        self.assertEqual(fails, [])
        self.assertTrue(any(w.startswith("O4") for w in warns))

    def test_too_few_holdout_cases_is_noted(self):
        _, _, notes, _ = compare({}, {}, [], [], [])
        self.assertTrue(any("too few" in n for n in notes))

    def test_o2_flags_prompt_text_copied_from_a_case(self):
        c = {"id": "fb-x", "question": "I left Acme on March 3 and my 4,000 ISOs expire in ninety days what now", "notes": ""}
        added = "When a user says they left Acme on March 3 and my 4,000 ISOs expire in ninety days, answer X."
        self.assertEqual([h[0] for h in leakage(added, [c])], ["fb-x"])
        self.assertEqual(leakage("Ask which grant they mean before calculating anything at all today.", [c]), [])

    def test_o3_split_is_fixed_by_id(self):
        wrong = ids_for("holdout", 1)[0]
        self.assertTrue(split_problems([{"id": wrong}], []))
        self.assertEqual(split_problems([{"id": ids_for("dev", 1)[0]}], [{"id": wrong}]), [])

    def test_split_share_is_about_thirty_percent(self):
        share = sum(split_for(f"fb-{i:06d}") == "holdout" for i in range(5000)) / 5000
        self.assertAlmostEqual(share, 0.3, delta=0.03)


if __name__ == "__main__":
    unittest.main()

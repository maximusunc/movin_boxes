"""Fills in the expected answers of an "answer" puzzle by running its reference solution.

    python3 -I puzzles/tools/fill_expect.py <puzzle-id>          write "expect" into every test
    python3 -I puzzles/tools/fill_expect.py <puzzle-id> --check  fail if any stored answer differs

Tests that use "expectAny" (several right answers) are left alone, but --check verifies the
reference's answer is one of them. Inputs are built the way the game passes them: lists hold
tuples, trees are TreeNode(val, left, right), grids are lists of rows of 0/1.
"""
import importlib.util
import json
import os
import sys


class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def frozen(x):
    return tuple(frozen(v) for v in x) if isinstance(x, list) else x


def build_tree(values):
    if not values:
        return None
    nodes = [None if v is None else TreeNode(frozen(v)) for v in values]
    kids = iter(nodes[1:])
    for node in nodes:
        if node is not None:
            node.left, node.right = next(kids, None), next(kids, None)
    return nodes[0]


def arg(spec):
    if "list" in spec:
        return [frozen(v) for v in spec["list"]]
    if "tree" in spec:
        return build_tree(spec["tree"])
    if "grid" in spec:
        g = spec["grid"]
        return [[1 if ch == "#" else 0 for ch in row] for row in g] if g and isinstance(g[0], str) else [list(r) for r in g]
    return spec["value"]


def plain(x):
    if isinstance(x, (list, tuple)):
        return [plain(v) for v in x]
    if isinstance(x, (set, frozenset)):
        return sorted((plain(v) for v in x), key=json.dumps)
    if isinstance(x, dict):
        return {str(k): plain(v) for k, v in x.items()}
    return x


def main():
    pid, check = sys.argv[1], "--check" in sys.argv
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", pid)
    path = os.path.join(root, "puzzle.json")
    puzzle = json.load(open(path))
    spec = importlib.util.spec_from_file_location("reference", os.path.join(root, "solutions", "reference.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    fn = getattr(mod, puzzle["entry"])
    sys.setrecursionlimit(10000)
    changed, bad = 0, []
    for t in puzzle["tests"]:
        got = plain(fn(*[arg(a) for a in t["data"]["args"]]))
        if "expectAny" in t["data"]:
            if check and got not in t["data"]["expectAny"]:
                bad.append(t["name"] + ": reference returned " + json.dumps(got) + ", not in expectAny")
            continue
        if t["data"].get("expect", object()) != got:
            if check:
                bad.append(t["name"] + ": stored " + json.dumps(t["data"].get("expect")) + ", reference returns " + json.dumps(got))
            t["data"]["expect"] = got
            changed += 1
    if check:
        if bad:
            print("\n".join(bad))
            sys.exit(1)
        print(pid + ": all stored answers match the reference")
        return
    # Keep the file's layout: one test per line, like the other puzzle files.
    tests = puzzle.pop("tests")
    text = json.dumps(puzzle, indent=2)[:-2] + ',\n  "tests": [\n' + ",\n".join("    " + json.dumps(t, separators=(", ", ": ")) for t in tests) + "\n  ]\n}\n"
    json.loads(text)
    open(path, "w").write(text)
    print(pid + ": updated " + str(changed) + " answer(s)")


main()

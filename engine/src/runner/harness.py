"""Runs player code inside Pyodide and reports what happened as JSON.

The host loads this file once per interpreter, then calls run_json(request_json) for each
submission. Nothing here talks to JavaScript: input and output are JSON strings, so the same
harness works in a Web Worker, in Node, or on a server.

Safety model: the real boundary is the WebAssembly sandbox inside a worker with no DOM, no
Node APIs and no network (enforced by the host). The checks here are guard rails that keep
scores honest and runs reproducible: an import allowlist, a reduced set of builtins, no access
to underscore attributes (which would let code read the grid without being counted), a line
budget, and fixed random seeds.
"""

import ast
import builtins
import json
import random
import sys
import traceback
import types

PLAYER_FILE = "<player>"
TOOL_ID = 3  # sys.monitoring tool slot; 0-2 and 5 are conventionally taken by debuggers/profilers

ALLOWED_MODULES = frozenset({
    "bisect", "collections", "copy", "dataclasses", "enum", "fractions", "functools", "heapq",
    "itertools", "math", "operator", "random", "re", "statistics", "string", "typing",
})
REMOVED_BUILTINS = frozenset({
    "breakpoint", "compile", "copyright", "credits", "eval", "exec", "exit", "globals", "help",
    "input", "license", "locals", "memoryview", "open", "quit", "vars",
})
ALLOWED_DUNDERS = frozenset({"__init__", "__name__", "__doc__"})
STDOUT_CAP = 10000


class LineLimit(BaseException):
    """Raised on every player line once the line budget is spent. BaseException so a plain
    `except Exception` doesn't swallow it; sys.monitoring raises it again on each later line, so
    even a bare `except:` can't keep the code running."""


class _Run:
    """State for the test currently running."""

    def __init__(self):
        self.reset(0, False, 0)

    def reset(self, limit, trace, max_events):
        self.limit = limit
        self.lines = 0
        self.line = 0
        self.stopped = False
        self.reads = 0
        self.cells = set()
        self.trace = trace
        self.events = []
        self.max_events = max_events
        self.truncated = False
        self.warnings = []


R = _Run()
_MON = sys.monitoring


def _on_line(code, line):
    if code.co_filename != PLAYER_FILE:
        return _MON.DISABLE  # never report this code location again
    R.line = line
    R.lines += 1
    if R.stopped or R.lines > R.limit:
        R.stopped = True
        raise LineLimit()


def _monitor(on):
    if on:
        if _MON.get_tool(TOOL_ID) is None:
            _MON.use_tool_id(TOOL_ID, "movin-boxes")
            _MON.register_callback(TOOL_ID, _MON.events.LINE, _on_line)
        _MON.set_events(TOOL_ID, _MON.events.LINE)
    else:
        _MON.set_events(TOOL_ID, 0)


def _warn(msg):
    if msg not in R.warnings and len(R.warnings) < 10:
        R.warnings.append(msg)


# ---------------------------------------------------------------- instrumented inputs
# Reads of these objects are what the game counts and animates. Each read is recorded as
# [arg, i, j, line]: which argument, the row (or list index), the column (-1 for lists), and
# the player's current source line.

def _read(arg, i, j, val):
    R.reads += 1
    R.cells.add((arg, i, j))
    if R.trace:
        if len(R.events) < R.max_events:
            R.events.append([arg, i, j, R.line])
        else:
            R.truncated = True
    return val


def _index(i, n, what):
    if isinstance(i, bool) or not isinstance(i, int):
        raise TypeError(what + " indices must be integers, not " + type(i).__name__)
    if i < -n or i >= n:
        raise IndexError(what + " " + str(i) + " is off the warehouse floor (0.." + str(n - 1) + ")")
    if i < 0:
        _warn("A negative " + what + " index wrapped around to the other side of the floor. Check your bounds.")
        i += n
    return i


def _frozen(x):
    """Lists inside inputs become tuples, so inputs can't be changed in place."""
    if isinstance(x, list):
        return tuple(_frozen(v) for v in x)
    return x


_READ_ONLY = "this input is read-only; copy it if you need to change it"


class Row:
    """One row of the floor. Reading row[c] counts as one read of cell (r, c)."""

    __slots__ = ("_a", "_r", "_d")

    def __init__(self, arg, r, data):
        self._a = arg
        self._r = r
        self._d = tuple(data)

    def __len__(self):
        return len(self._d)

    def __getitem__(self, c):
        if isinstance(c, slice):
            return [_read(self._a, self._r, i, self._d[i]) for i in range(*c.indices(len(self._d)))]
        c = _index(c, len(self._d), "column")
        return _read(self._a, self._r, c, self._d[c])

    def __iter__(self):
        for c in range(len(self._d)):
            yield _read(self._a, self._r, c, self._d[c])

    def __contains__(self, val):
        return any(v == val for v in self)

    def __setitem__(self, c, val):
        raise TypeError("the warehouse floor is read-only; copy it if you need to mark cells")

    def __eq__(self, other):
        return list(self) == list(other)

    __hash__ = None

    def __repr__(self):
        return repr(list(self))


class Grid:
    """The warehouse floor. Reading grid[r][c] counts as one read of that cell."""

    __slots__ = ("_rows",)

    def __init__(self, arg, rows):
        self._rows = tuple(Row(arg, r, row) for r, row in enumerate(rows))

    def __len__(self):
        return len(self._rows)

    def __getitem__(self, r):
        if isinstance(r, slice):
            return list(self._rows[r])
        return self._rows[_index(r, len(self._rows), "row")]

    def __iter__(self):
        return iter(self._rows)

    def __setitem__(self, r, val):
        raise TypeError("the warehouse floor is read-only; copy it if you need to mark cells")

    __hash__ = None

    def __repr__(self):
        return "\n".join(repr(row) for row in self._rows)


class List:
    """A read-only list input. Reading items[i] (or iterating) counts as one read per item."""

    __slots__ = ("_a", "_d")

    def __init__(self, arg, items):
        self._a = arg
        self._d = tuple(_frozen(v) for v in items)

    def __len__(self):
        return len(self._d)

    def __getitem__(self, i):
        n = len(self._d)
        if isinstance(i, slice):
            return [_read(self._a, k, -1, self._d[k]) for k in range(*i.indices(n))]
        if isinstance(i, bool) or not isinstance(i, int):
            raise TypeError("list indices must be integers or slices, not " + type(i).__name__)
        if i < -n or i >= n:
            raise IndexError("list index " + str(i) + " out of range (0.." + str(n - 1) + ")")
        k = i + n if i < 0 else i
        return _read(self._a, k, -1, self._d[k])

    def __iter__(self):
        for k in range(len(self._d)):
            yield _read(self._a, k, -1, self._d[k])

    def __contains__(self, val):
        return any(v == val for v in self)

    def __setitem__(self, i, val):
        raise TypeError(_READ_ONLY)

    def __delitem__(self, i):
        raise TypeError(_READ_ONLY)

    def __eq__(self, other):
        return list(self) == list(other)

    __hash__ = None

    def __repr__(self):
        return repr(list(self))


class TreeNode:
    """A node of a read-only binary tree input. Reading node.val, node.left or node.right counts
    as one read of that node."""

    __slots__ = ("_a", "_i", "_v", "_l", "_r")

    def __init__(self, arg, index, val):
        object.__setattr__(self, "_a", arg)
        object.__setattr__(self, "_i", index)
        object.__setattr__(self, "_v", val)
        object.__setattr__(self, "_l", None)
        object.__setattr__(self, "_r", None)

    @property
    def val(self):
        return _read(self._a, self._i, -1, self._v)

    @property
    def left(self):
        return _read(self._a, self._i, -1, self._l)

    @property
    def right(self):
        return _read(self._a, self._i, -1, self._r)

    def __setattr__(self, name, value):
        raise TypeError("the tree is read-only; build your own structure if you need to change it")

    def __repr__(self):
        return "TreeNode(" + repr(self._v) + ")"


def _build_tree(arg, values):
    """Level-order values (None for a gap) -> root TreeNode. Node i is the i-th non-None value."""
    if not values or values[0] is None:
        return None
    nodes = []
    for v in values:
        nodes.append(None if v is None else TreeNode(arg, sum(1 for n in nodes if n is not None), _frozen(v)))
    kids = iter(nodes[1:])
    for node in nodes:
        if node is None:
            continue
        object.__setattr__(node, "_l", next(kids, None))
        object.__setattr__(node, "_r", next(kids, None))
    return nodes[0]


# ---------------------------------------------------------------- sandbox guard rails

class Forbidden(Exception):
    def __init__(self, msg, line):
        super().__init__(msg)
        self.line = line


def _check_source(tree):
    """Rejects attribute access that could reach the grid's raw data or interpreter internals."""
    for node in ast.walk(tree):
        if isinstance(node, ast.Attribute):
            name = node.attr
            if not name.startswith("_") or name in ALLOWED_DUNDERS:
                continue
            on_self = isinstance(node.value, ast.Name) and node.value.id in ("self", "cls")
            if on_self and not (name.startswith("__") and name.endswith("__")):
                continue  # your own private attributes are fine
            raise Forbidden("Attribute ." + name + " isn't available in the warehouse.", node.lineno)


def _attr_guard(fn):
    def guarded(obj, name, *rest):
        if isinstance(name, str) and name.startswith("_") and name not in ALLOWED_DUNDERS:
            raise AttributeError("attribute " + name + " isn't available in the warehouse")
        return fn(obj, name, *rest)
    guarded.__name__ = fn.__name__
    return guarded


_real_import = builtins.__import__


def _copy_module(mod):
    # A fresh copy per run, so monkeypatching a module can't leak into later runs.
    clone = types.ModuleType(mod.__name__)
    clone.__dict__.update(mod.__dict__)
    return clone


def _player_import(name, globals=None, locals=None, fromlist=(), level=0):
    top = name.partition(".")[0]
    if level != 0 or top not in ALLOWED_MODULES:
        raise ImportError("Module '" + name + "' isn't available in the warehouse. You can use: " + ", ".join(sorted(ALLOWED_MODULES)) + ".")
    mod = _real_import(name, globals, locals, fromlist, level)
    return _copy_module(mod)


def _player_builtins():
    b = {k: v for k, v in builtins.__dict__.items() if k not in REMOVED_BUILTINS}
    b["__import__"] = _player_import
    for name in ("getattr", "setattr", "delattr", "hasattr"):
        b[name] = _attr_guard(getattr(builtins, name))
    return b


# ---------------------------------------------------------------- results

def _jsonify(x, depth=0):
    if x is None or isinstance(x, (bool, str)):
        return x
    if isinstance(x, int):
        return x if -2 ** 53 < x < 2 ** 53 else {"__int": str(x)}
    if isinstance(x, float):
        return x if x == x and x not in (float("inf"), float("-inf")) else {"__float": repr(x)}
    if depth > 20:
        return {"__repr": "..."}
    if isinstance(x, (list, tuple)):
        return [_jsonify(v, depth + 1) for v in x[:100000]]
    if isinstance(x, dict):
        return {"__dict": [[_jsonify(k, depth + 1), _jsonify(v, depth + 1)] for k, v in list(x.items())[:10000]]}
    if isinstance(x, (set, frozenset)):
        return {"__set": [_jsonify(v, depth + 1) for v in list(x)[:10000]]}
    if isinstance(x, (Grid, Row)):
        return {"__repr": "the grid itself"}
    if isinstance(x, List):
        return {"__repr": "the input list itself"}
    if isinstance(x, TreeNode):
        return {"__repr": "a tree node (" + repr(x._v) + ")"}
    try:
        if type(x).__name__ == "deque":
            return [_jsonify(v, depth + 1) for v in list(x)[:100000]]
        return {"__repr": repr(x)[:200]}
    except Exception:
        return {"__repr": "<" + type(x).__name__ + ">"}


def _player_error(exc):
    """Describes an exception from player code, keeping only the player's frames."""
    tb = traceback.extract_tb(exc.__traceback__)
    frames = [f for f in tb if f.filename == PLAYER_FILE]
    line = frames[-1].lineno if frames else None
    if isinstance(exc, SyntaxError) and exc.filename == PLAYER_FILE:
        line = exc.lineno
    if isinstance(exc, Forbidden):
        line = exc.line
    lines = ["Line " + str(f.lineno) + (", in " + f.name if f.name != "<module>" else "") for f in frames[-8:]]
    msg = str(exc)
    if isinstance(exc, SyntaxError):
        msg = exc.msg
    out = {"type": type(exc).__name__, "message": msg, "traceback": "\n".join(lines)}
    if line is not None:
        out["line"] = line
    return out


class _Stdout:
    def __init__(self):
        self.parts = []
        self.size = 0

    def write(self, s):
        s = str(s)
        if self.size < STDOUT_CAP:
            self.parts.append(s[:STDOUT_CAP - self.size])
        self.size += len(s)
        return len(s)

    def flush(self):
        pass

    def text(self):
        t = "".join(self.parts)
        return t + ("\n[output cut off]" if self.size > STDOUT_CAP else "")


def _make_arg(spec, index):
    kind = spec["kind"]
    if kind == "grid":
        return Grid(index, spec["rows"])
    if kind == "list":
        return List(index, spec["items"])
    if kind == "tree":
        return _build_tree(index, spec["values"])
    if kind == "cell":
        return (spec["at"][0], spec["at"][1])
    if kind == "cells":
        return [(c[0], c[1]) for c in spec["at"]]
    if kind == "value":
        return spec["value"]
    raise ValueError("unknown argument kind " + repr(kind))


def _metrics():
    return {"reads": R.reads, "distinct": len(R.cells), "lines": R.lines}


def _run_test(fn, test, req, index):
    trace = index in req.get("trace", [])
    R.reset(req["limits"]["lines"], trace, req.get("maxEvents", 20000))
    random.seed(req.get("seed", 0))
    out = _Stdout()
    res = {"ok": False}
    old_out, old_err = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = out
    try:
        args = [_make_arg(a, i) for i, a in enumerate(test["args"])]
        _monitor(True)
        try:
            ret = fn(*args)
        finally:
            _monitor(False)
        if R.stopped:  # the code caught LineLimit and returned anyway
            raise LineLimit()
        res["ok"] = True
        res["ret"] = _jsonify(ret)
    except LineLimit:
        res["stopped"] = "lines"
    except KeyboardInterrupt:
        res["stopped"] = "time"
    except RecursionError as e:
        res["error"] = _player_error(e)
        res["error"]["message"] = "Recursion went too deep. Check that every recursive call gets closer to a base case."
    except BaseException as e:
        res["error"] = _player_error(e)
    finally:
        sys.stdout, sys.stderr = old_out, old_err
    res["metrics"] = _metrics()
    res["stdout"] = out.text()
    if R.warnings:
        res["warnings"] = list(R.warnings)
    if trace:
        res["events"] = R.events
        if R.truncated:
            res["eventsTruncated"] = True
    return res


def _setup(req):
    """Compiles and runs the module, returning the entry function or raising."""
    code = req["code"]
    tree = ast.parse(code, PLAYER_FILE)
    _check_source(tree)
    ns = {"__name__": "__main__", "__builtins__": _player_builtins()}
    R.reset(req["limits"]["lines"], False, 0)
    random.seed(req.get("seed", 0))
    out = _Stdout()
    old_out, old_err = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = out
    try:
        _monitor(True)
        try:
            exec(compile(tree, PLAYER_FILE, "exec"), ns)
        finally:
            _monitor(False)
    finally:
        sys.stdout, sys.stderr = old_out, old_err
    if R.stopped:
        raise LineLimit()
    entry = req["entry"]
    fn = ns.get(entry)
    if not callable(fn):
        raise NameError("Define a function named " + entry + "(" + ", ".join(req.get("params", [])) + ").")
    return fn


def run(req):
    try:
        fn = _setup(req)
    except LineLimit:
        return {"setupError": {"type": "LineLimit", "message": "Your code ran out of steps before " + req["entry"] + "() was even called. Check for a loop at the top level.", "traceback": ""}}
    except KeyboardInterrupt:
        return {"setupError": {"type": "TimeLimit", "message": "Your code ran out of time before " + req["entry"] + "() was even called.", "traceback": ""}}
    except BaseException as e:
        return {"setupError": _player_error(e)}
    return {"tests": [_run_test(fn, t, req, i) for i, t in enumerate(req["tests"])]}


def run_json(request_json):
    return json.dumps(run(json.loads(request_json)), separators=(",", ":"))

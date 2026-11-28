# Correct (depth-first topological sort with cycle detection), but it reads the
# dependency list twice: once to count jobs' prerequisites, once to build the graph.
def solve(n, deps):
    for a, b in deps:  # an unnecessary first pass
        pass
    after = [[] for _ in range(n)]
    for a, b in deps:
        after[a].append(b)
    state = [0] * n  # 0 new, 1 in progress, 2 done
    order = []

    def visit(j):
        if state[j] == 1:
            return False  # loop
        if state[j] == 2:
            return True
        state[j] = 1
        for k in after[j]:
            if not visit(k):
                return False
        state[j] = 2
        order.append(j)
        return True

    for j in range(n):
        if not visit(j):
            return []
    return order[::-1]

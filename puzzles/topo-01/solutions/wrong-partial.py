# Mistake: Kahn's algorithm, but returns the jobs it managed to order even when
# a loop leaves some jobs stuck. It should return [].
from collections import deque


def solve(n, deps):
    needs = [0] * n
    unlocks = [[] for _ in range(n)]
    for a, b in deps:
        needs[b] += 1
        unlocks[a].append(b)
    ready = deque(j for j in range(n) if needs[j] == 0)
    order = []
    while ready:
        j = ready.popleft()
        order.append(j)
        for k in unlocks[j]:
            needs[k] -= 1
            if needs[k] == 0:
                ready.append(k)
    return order

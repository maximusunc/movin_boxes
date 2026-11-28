from collections import deque


def solve(n, deps):
    needs = [0] * n                   # unfinished jobs each job still waits on
    unlocks = [[] for _ in range(n)]  # jobs each job unblocks
    for a, b in deps:                 # read each dependency once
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
    return order if len(order) == n else []  # leftovers mean a loop

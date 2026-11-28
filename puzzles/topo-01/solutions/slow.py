# Correct but wasteful: to find the next job, re-scans every dependency to check
# whether any unfinished job still blocks it.
def solve(n, deps):
    done = [False] * n
    order = []
    for _ in range(n):
        picked = -1
        for j in range(n):
            if done[j]:
                continue
            blocked = False
            for a, b in deps:
                if b == j and not done[a]:
                    blocked = True
                    break
            if not blocked:
                picked = j
                break
        if picked == -1:
            return []  # every remaining job is blocked: a loop
        done[picked] = True
        order.append(picked)
    return order

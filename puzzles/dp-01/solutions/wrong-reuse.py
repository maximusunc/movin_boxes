# Mistake: lets an item be loaded more than once (that's a different puzzle).
def solve(items, capacity):
    best = [0] * (capacity + 1)
    pick = [-1] * (capacity + 1)
    for c in range(capacity + 1):
        for i, (w, v) in enumerate(items):
            if w <= c and best[c - w] + v > best[c]:
                best[c] = best[c - w] + v
                pick[c] = i
    chosen, c = [], capacity
    while c > 0 and pick[c] != -1:
        chosen.append(pick[c])
        c -= items[pick[c]][0]
    return chosen

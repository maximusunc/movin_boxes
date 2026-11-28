# Mistake: greedy by value per unit of weight. Often good, not always best.
def solve(items, capacity):
    order = sorted(range(len(items)), key=lambda i: items[i][1] / items[i][0], reverse=True)
    chosen, used = [], 0
    for i in order:
        w, v = items[i]
        if used + w <= capacity:
            chosen.append(i)
            used += w
    return sorted(chosen)

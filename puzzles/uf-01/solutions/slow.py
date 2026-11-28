# Correct but wasteful: gives every station its own label, then keeps re-reading every belt,
# copying the smaller label across, until no label changes.
def solve(n, belts):
    label = list(range(n))
    changed = True
    while changed:
        changed = False
        for a, b in belts:
            lo = min(label[a], label[b])
            if label[a] != lo or label[b] != lo:
                label[a] = label[b] = lo
                changed = True
    return len(set(label))

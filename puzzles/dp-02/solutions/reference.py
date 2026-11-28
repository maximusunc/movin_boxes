def solve(sizes, total):
    sizes = list(sizes)  # read each size once
    NONE = total + 1  # more pallets than any real answer needs
    fewest = [0] + [NONE] * total  # fewest[t] = fewest pallets adding up to t
    for t in range(1, total + 1):
        best = NONE
        for s in sizes:
            if s <= t and fewest[t - s] + 1 < best:
                best = fewest[t - s] + 1
        fewest[t] = best
    return fewest[total] if fewest[total] <= total else -1

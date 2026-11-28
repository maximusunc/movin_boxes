# Mistake: windows that only touch (one ends at 5, the next starts at 5) aren't merged.
def solve(windows):
    merged = []
    for start, end in sorted(windows):
        if merged and start < merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged

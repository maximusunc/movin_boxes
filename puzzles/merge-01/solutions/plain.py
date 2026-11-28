# Correct, but sorts positions by reading the windows again for every comparison key,
# then reads each window a second time while merging: silver.
def solve(windows):
    order = sorted(range(len(windows)), key=lambda i: windows[i])
    merged = []
    for i in order:
        start, end = windows[i]
        if merged and start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged

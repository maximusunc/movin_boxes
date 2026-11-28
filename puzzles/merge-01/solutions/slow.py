# Correct but wasteful: for each window, scans every other window to grow it, over and over.
def solve(windows):
    n = len(windows)
    used = [False] * n
    merged = []
    for i in range(n):
        if used[i]:
            continue
        used[i] = True
        lo, hi = windows[i]
        grew = True
        while grew:
            grew = False
            for j in range(n):
                if not used[j]:
                    a, b = windows[j]
                    if a <= hi and b >= lo:
                        lo, hi = min(lo, a), max(hi, b)
                        used[j] = True
                        grew = True
        merged.append([lo, hi])
    return sorted(merged)

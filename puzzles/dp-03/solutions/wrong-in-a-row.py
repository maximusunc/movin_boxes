# Mistake: counts the longest run of boxes that rise one after another with nothing in
# between. The stack may skip boxes.
def solve(heights):
    best = run = 0
    last = None
    for h in heights:
        run = run + 1 if last is not None and h > last else 1
        best = max(best, run)
        last = h
    return best

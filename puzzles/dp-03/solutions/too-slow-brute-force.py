# Right idea, far too slow: tries every subsequence (keep or skip each box). Fine for a
# dozen boxes, hopeless for thirty-six (about 69 billion subsequences). It runs out of steps.
def solve(heights):
    n = len(heights)

    def go(i, last):
        if i == n:
            return 0
        best = go(i + 1, last)  # skip box i
        if last is None or heights[i] > last:
            best = max(best, 1 + go(i + 1, heights[i]))  # keep box i
        return best

    return go(0, None)

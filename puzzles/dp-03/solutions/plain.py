# Correct O(n^2) table: best[i] is the longest rising stack ending with box i. Rereads
# heights[j] for every pair of boxes: silver.
def solve(heights):
    n = len(heights)
    best = [1] * n
    for i in range(n):
        for j in range(i):
            if heights[j] < heights[i] and best[j] + 1 > best[i]:
                best[i] = best[j] + 1
    return max(best) if n else 0

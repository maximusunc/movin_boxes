# Correct but wasteful: every box starts as a stack of 1, then keeps passing over every pair
# of boxes, raising stacks, until a full pass changes nothing. One pass per extra box.
def solve(heights):
    n = len(heights)
    best = [1] * n
    changed = True
    while changed:
        changed = False
        for i in range(n):
            for j in range(i + 1, n):
                if heights[i] < heights[j] and best[i] + 1 > best[j]:
                    best[j] = best[i] + 1
                    changed = True
    return max(best) if n else 0

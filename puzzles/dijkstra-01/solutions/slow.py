# Correct but wasteful: Bellman-Ford style. Relaxes every cell, over and over, until nothing
# improves. No priority queue, so it re-reads the whole floor on every pass.
def solve(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    INF = float("inf")
    best = {start: 0}
    prev = {start: None}
    changed = True
    while changed:
        changed = False
        for r in range(rows):
            for c in range(cols):
                if (r, c) not in best:
                    continue
                for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                    if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] >= 0:
                        nd = best[(r, c)] + grid[nr][nc]
                        if nd < best.get((nr, nc), INF):
                            best[(nr, nc)] = nd
                            prev[(nr, nc)] = (r, c)
                            changed = True
    if goal not in best:
        return []
    path, cell = [], goal
    while cell is not None:
        path.append(cell)
        cell = prev[cell]
    return path[::-1]

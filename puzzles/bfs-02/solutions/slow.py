# Correct but wasteful: a separate BFS from each charger, keeping the smallest distance.
# Reads the floor once per charger instead of once overall.
from collections import deque


def solve(grid, chargers):
    rows, cols = len(grid), len(grid[0])
    best = [[-1] * cols for _ in range(rows)]
    for start in chargers:
        dist = {start: 0}
        queue = deque([start])
        while queue:
            r, c = queue.popleft()
            d = dist[(r, c)]
            if best[r][c] == -1 or d < best[r][c]:
                best[r][c] = d
            for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= nr < rows and 0 <= nc < cols and (nr, nc) not in dist and grid[nr][nc] == 0:
                    dist[(nr, nc)] = d + 1
                    queue.append((nr, nc))
    return best

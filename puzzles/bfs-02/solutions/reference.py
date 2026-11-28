from collections import deque


def solve(grid, chargers):
    rows, cols = len(grid), len(grid[0])
    dist = [[-1] * cols for _ in range(rows)]
    checked = [[False] * cols for _ in range(rows)]  # cells already read
    queue = deque()
    for r, c in chargers:  # every charger starts the search at distance 0
        dist[r][c] = 0
        checked[r][c] = True
        queue.append((r, c))
    while queue:
        r, c = queue.popleft()
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < rows and 0 <= nc < cols and not checked[nr][nc]:
                checked[nr][nc] = True
                if grid[nr][nc] == 0:
                    dist[nr][nc] = dist[r][c] + 1
                    queue.append((nr, nc))
    return dist

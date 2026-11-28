# Mistake: allows diagonal moves, so the route is "shorter" than the rules permit.
from collections import deque


def solve(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    prev = {start: None}
    queue = deque([start])
    while queue:
        cell = queue.popleft()
        if cell == goal:
            path = []
            while cell is not None:
                path.append(cell)
                cell = prev[cell]
            return path[::-1]
        r, c = cell
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols and (nr, nc) not in prev and grid[nr][nc] != 1:
                    prev[(nr, nc)] = cell
                    queue.append((nr, nc))
    return []

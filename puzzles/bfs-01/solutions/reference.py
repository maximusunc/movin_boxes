from collections import deque


def solve(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    prev = {start: None}  # every open cell reached, and where it was reached from
    checked = {start}     # every cell already read, shelves included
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
        for nxt in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            nr, nc = nxt
            if 0 <= nr < rows and 0 <= nc < cols and nxt not in checked:
                checked.add(nxt)
                if grid[nr][nc] == 0:
                    prev[nxt] = cell
                    queue.append(nxt)
    return []

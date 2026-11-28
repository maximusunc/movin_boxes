# Mistake: depth-first search finds *a* route, usually not the shortest.
def solve(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    seen = {start}
    path = [start]

    def go(cell):
        if cell == goal:
            return True
        r, c = cell
        for nr, nc in ((r, c + 1), (r + 1, c), (r, c - 1), (r - 1, c)):
            if 0 <= nr < rows and 0 <= nc < cols and (nr, nc) not in seen and grid[nr][nc] != 1:
                seen.add((nr, nc))
                path.append((nr, nc))
                if go((nr, nc)):
                    return True
                path.pop()
        return False

    return path if go(start) else []

def solve(grid):
    rows, cols = len(grid), len(grid[0])
    floor = [list(row) for row in grid]  # read every cell exactly once
    seen = set()
    biggest = 0
    for r in range(rows):
        for c in range(cols):
            if floor[r][c] == 1 and (r, c) not in seen:
                seen.add((r, c))
                todo = [(r, c)]
                size = 0
                while todo:
                    a, b = todo.pop()
                    size += 1
                    for na, nb in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= na < rows and 0 <= nb < cols and floor[na][nb] == 1 and (na, nb) not in seen:
                            seen.add((na, nb))
                            todo.append((na, nb))
                biggest = max(biggest, size)
    return biggest

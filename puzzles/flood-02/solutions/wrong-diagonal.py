# Mistake: treats pallets that only touch at a corner as part of the same stack.
def solve(grid):
    rows, cols = len(grid), len(grid[0])
    floor = [list(row) for row in grid]
    seen, biggest = set(), 0
    for r in range(rows):
        for c in range(cols):
            if floor[r][c] == 1 and (r, c) not in seen:
                seen.add((r, c))
                todo = [(r, c)]
                size = 0
                while todo:
                    a, b = todo.pop()
                    size += 1
                    for da in (-1, 0, 1):
                        for db in (-1, 0, 1):
                            na, nb = a + da, b + db
                            if 0 <= na < rows and 0 <= nb < cols and floor[na][nb] == 1 and (na, nb) not in seen:
                                seen.add((na, nb))
                                todo.append((na, nb))
                biggest = max(biggest, size)
    return biggest

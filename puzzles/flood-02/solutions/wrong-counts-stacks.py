# Mistake: returns how many stacks there are, not how many pallets are in the biggest one.
def solve(grid):
    rows, cols = len(grid), len(grid[0])
    floor = [list(row) for row in grid]
    seen, stacks = set(), 0
    for r in range(rows):
        for c in range(cols):
            if floor[r][c] == 1 and (r, c) not in seen:
                stacks += 1
                seen.add((r, c))
                todo = [(r, c)]
                while todo:
                    a, b = todo.pop()
                    for na, nb in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= na < rows and 0 <= nb < cols and floor[na][nb] == 1 and (na, nb) not in seen:
                            seen.add((na, nb))
                            todo.append((na, nb))
    return stacks

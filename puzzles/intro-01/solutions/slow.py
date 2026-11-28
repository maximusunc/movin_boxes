# Correct, but reads the whole aisle first, including cells behind the robot and past the goal.
def solve(grid, start, goal):
    r, c0 = start
    row = [grid[r][c] for c in range(len(grid[r]))]
    if any(row[c] == 1 for c in range(c0, goal[1] + 1)):
        return []
    return [(r, c) for c in range(c0, goal[1] + 1)]

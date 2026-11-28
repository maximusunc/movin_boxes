# Mistake: drives straight to the goal without looking for shelves.
def solve(grid, start, goal):
    r, c0 = start
    return [(r, c) for c in range(c0, goal[1] + 1)]

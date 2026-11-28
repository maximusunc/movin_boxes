# Mistake: counts everyone in the chart, not the number of levels.
def solve(root):
    if root is None:
        return 0
    return 1 + solve(root.left) + solve(root.right)

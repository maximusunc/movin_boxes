# Mistake: only compares each shelf with its direct children, so a label deeper down
# on the wrong side of a shelf higher up slips through.
def solve(root):
    if root is None:
        return True
    label, left, right = root.val, root.left, root.right
    if left is not None and left.val >= label:
        return False
    if right is not None and right.val <= label:
        return False
    return solve(left) and solve(right)

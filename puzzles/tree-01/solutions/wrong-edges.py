# Mistake: counts the steps from the top to the deepest person, one less than the number of levels.
def solve(root):
    def depth(node):
        if node is None:
            return 0
        return 1 + max(depth(node.left), depth(node.right))
    return max(0, depth(root) - 1)

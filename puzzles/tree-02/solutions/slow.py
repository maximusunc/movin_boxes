# Correct but wasteful: for every shelf, walks its whole left branch and whole right branch
# again to compare every label below it.
def solve(root):
    def labels(node):
        if node is None:
            return []
        return labels(node.left) + [node.val] + labels(node.right)

    def check(node):
        if node is None:
            return True
        label = node.val
        if any(x >= label for x in labels(node.left)):
            return False
        if any(x <= label for x in labels(node.right)):
            return False
        return check(node.left) and check(node.right)

    return check(root)

def solve(root, a, b):
    def find(node):
        # Returns a or b if either is under node, or their common manager if both are.
        if node is None:
            return None
        v = node.val
        if v == a or v == b:
            return v  # the other one is either below here (so this is the answer) or elsewhere
        left = find(node.left)
        right = find(node.right)
        if left is not None and right is not None:
            return v
        return left if left is not None else right
    return find(root)
